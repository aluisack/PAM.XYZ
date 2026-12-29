'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

// Cliente de Supabase para el navegador (obtener la sesión del usuario)
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function ScanPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Activar cámara trasera al entrar a la página
  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        'No se pudo acceder a la cámara. Revisa los permisos o ingresa el código manualmente.'
      );
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, []);

  // Enviar código al endpoint /api/claim-cube
  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      setErrorMsg('Ingresa el código de tu cubo PAM.');
      return;
    }

    setLoading(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setErrorMsg('Debes iniciar sesión antes de activar tu cubo.');
        setLoading(false);
        return;
      }

      const res = await fetch('/api/claim-cube', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          code: cleanCode,
          nickname: nickname.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'No se pudo activar el cubo.');
      }

      setSuccessMsg(`¡${data.species.common_name} activado! Abriendo tu experiencia...`);
      stopCamera();

      // Redirigir a la vista del animal en vivo
      setTimeout(() => {
        router.push(`/animal/${data.species.slug}`);
      }, 900);
    } catch (err: any) {
      setErrorMsg(err.message || 'Ocurrió un error al validar el cubo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col items-center px-4 py-6">
      <div className="w-full max-w-md space-y-6">
        <header className="text-center space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">PAM · Escaneo de Cubo</h1>
          <p className="text-sm text-neutral-400">
            Apunta a las caras de tu cubo de madera o ingresa su código para activarlo.
          </p>
        </header>

        {/* Visor de cámara */}
        <section className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl bg-neutral-900 border border-neutral-800">
          <video
            ref={videoRef}
            playsInline
            muted
            className="h-full w-full object-cover"
          />

          {/* Marco guía para alinear el cubo */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-52 w-52 rounded-2xl border-2 border-emerald-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
          </div>

          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2 px-3">
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="rounded-full bg-neutral-900/80 px-4 py-1.5 text-xs font-medium text-neutral-200 border border-neutral-700"
              >
                Pausar cámara
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-medium text-white"
              >
                Activar cámara
              </button>
            )}
          </div>
        </section>

        {cameraError && (
          <p className="text-xs text-amber-400 text-center">{cameraError}</p>
        )}

        {/* Formulario de activación / respaldo manual */}
        <form
          onSubmit={handleClaim}
          className="rounded-2xl bg-neutral-900 border border-neutral-800 p-4 space-y-4"
        >
          <div className="space-y-1">
            <label htmlFor="cube-code" className="block text-xs font-medium text-neutral-300">
              Código del cubo
            </label>
            <input
              id="cube-code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Ej: PAM-JAG-001"
              autoCapitalize="characters"
              className="w-full rounded-xl bg-neutral-950 border border-neutral-700 px-3 py-2.5 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="nickname" className="block text-xs font-medium text-neutral-300">
              Nombre para tu animal (opcional)
            </label>
            <input
              id="nickname"
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Ej: Balam"
              maxLength={40}
              className="w-full rounded-xl bg-neutral-950 border border-neutral-700 px-3 py-2.5 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-400 bg-red-950/50 border border-red-900/60 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          {successMsg && (
            <p className="text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-900/60 rounded-lg px-3 py-2">
              {successMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            {loading ? 'Validando cubo...' : 'Activar mi animal'}
          </button>
        </form>
      </div>
    </main>
  );
}