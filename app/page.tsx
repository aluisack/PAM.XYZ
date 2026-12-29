import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  // Leer las especies desde Supabase
  const { data: species } = await supabase
    .from('species')
    .select('id, slug, common_name, scientific_name, nom059_status')
    .order('common_name', { ascending: true });

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      {/* Encabezado principal */}
      <section className="mx-auto max-w-4xl px-4 py-16 text-center space-y-6">
        <span className="inline-block rounded-full bg-red-950/80 border border-red-800/70 px-4 py-1 text-xs font-semibold tracking-wider uppercase text-red-400">
          Protección Animal México
        </span>

        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
          Activa tu cubo de madera en{' '}
          <span className="text-red-500">realidad aumentada</span>
        </h1>

        <p className="mx-auto max-w-2xl text-base text-neutral-400 leading-relaxed">
          Escanea las caras de tu cubo PAM para desbloquear la ficha de conservación,
          seguir el estado de tu especie y acceder a su experiencia interactiva en vivo.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <Link
            href="/scan"
            className="rounded-xl bg-red-600 hover:bg-red-500 px-7 py-3 text-sm font-semibold text-white transition-colors shadow-lg shadow-red-950/50"
          >
            Escanear mi cubo
          </Link>
          <a
            href="#especies"
            className="rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 px-7 py-3 text-sm font-semibold text-neutral-200 transition-colors"
          >
            Ver especies
          </a>
        </div>
      </section>

      {/* Catálogo de especies conectadas a Supabase */}
      <section id="especies" className="mx-auto max-w-4xl px-4 pb-20 space-y-6">
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <h2 className="text-lg font-semibold">Especies protegidas en PAM</h2>
          <span className="text-xs text-neutral-500">
            {species?.length ?? 0} registradas
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {species?.map((item) => (
            <Link
              key={item.id}
              href={`/animal/${item.slug}`}
              className="group rounded-2xl bg-neutral-900 border border-neutral-800 hover:border-red-600/70 p-5 space-y-3 transition-colors"
            >
              <span className="inline-block rounded-full bg-red-950/60 border border-red-900/60 px-2.5 py-0.5 text-[11px] font-medium text-red-400">
                {item.nom059_status}
              </span>

              <div>
                <h3 className="text-lg font-bold group-hover:text-red-400 transition-colors">
                  {item.common_name}
                </h3>
                {item.scientific_name && (
                  <p className="text-xs italic text-neutral-500">
                    {item.scientific_name}
                  </p>
                )}
              </div>

              <p className="text-xs font-medium text-neutral-400 group-hover:text-neutral-200">
                Ver ficha y progreso →
              </p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}