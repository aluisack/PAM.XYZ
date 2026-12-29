import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Cliente con Service Role para ejecutar operaciones seguras de reclamación
// (Asegúrate de tener estas variables en tu .env.local y en Vercel)
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: Request) {
  try {
    // 1. Obtener el token del usuario autenticado desde el header Authorization
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'No autorizado. Inicia sesión para reclamar tu cubo.' },
        { status: 401 }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Sesión inválida o expirada.' },
        { status: 401 }
      );
    }

    // 2. Leer y validar el cuerpo de la petición
    const body = await request.json();
    const rawCode = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
    const nickname =
      typeof body?.nickname === 'string' && body.nickname.trim().length > 0
        ? body.nickname.trim().slice(0, 40)
        : null;

    if (!rawCode) {
      return NextResponse.json(
        { error: 'Falta el código del cubo.' },
        { status: 400 }
      );
    }

    // 3. Buscar el cubo físico y los datos de su especie
    const { data: cube, error: cubeError } = await supabaseAdmin
      .from('pam_cubes')
      .select(`
        id,
        code,
        is_claimed,
        species:species_id (
          id,
          slug,
          common_name,
          scientific_name,
          nom059_status,
          live_feed_url,
          habitat_summary
        )
      `)
      .eq('code', rawCode)
      .single();

    if (cubeError || !cube) {
      return NextResponse.json(
        { error: 'Código no encontrado. Verifica el código grabado en tu cubo PAM.' },
        { status: 404 }
      );
    }

    if (cube.is_claimed) {
      return NextResponse.json(
        { error: 'Este cubo ya fue activado anteriormente.' },
        { status: 409 }
      );
    }

    // 4. Marcar el cubo como reclamado de forma atómica (evita doble reclamación)
    const { data: updatedCube, error: updateError } = await supabaseAdmin
      .from('pam_cubes')
      .update({ is_claimed: true })
      .eq('id', cube.id)
      .eq('is_claimed', false)
      .select('id')
      .single();

    if (updateError || !updatedCube) {
      return NextResponse.json(
        { error: 'El cubo ya está siendo reclamado o hubo un conflicto. Intenta de nuevo.' },
        { status: 409 }
      );
    }

    // 5. Registrar el animal en la cuenta del usuario
    const { data: userAnimal, error: insertError } = await supabaseAdmin
      .from('user_animals')
      .insert({
        user_id: user.id,
        cube_id: cube.id,
        nickname,
        level: 1,
        xp: 0,
      })
      .select()
      .single();

    if (insertError) {
      // Revertir estado del cubo si falla la inserción
      await supabaseAdmin
        .from('pam_cubes')
        .update({ is_claimed: false })
        .eq('id', cube.id);

      return NextResponse.json(
        { error: 'No se pudo activar el animal en tu cuenta.' },
        { status: 500 }
      );
    }

    // 6. Responder con los datos listos para redirigir a /animal/[slug]
    return NextResponse.json(
      {
        message: 'Cubo activado correctamente.',
        animal: userAnimal,
        species: cube.species,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Error en /api/claim-cube:', err);
    return NextResponse.json(
      { error: 'Error interno del servidor.' },
      { status: 500 }
    );
  }
}