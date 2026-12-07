import { useEffect, useRef, useState } from "react";
import { createId } from "./model";
import type { Medium } from "./storage";

function waitForMedia(element: HTMLMediaElement) {
  return new Promise<void>((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timeout);
      element.removeEventListener("canplay", loaded);
      element.removeEventListener("error", failed);
      if (error) reject(error);
      else resolve();
    };
    const loaded = () => finish();
    const failed = () => finish(new Error("El navegador no pudo decodificar el audio."));
    const timeout = window.setTimeout(failed, 8000);
    element.addEventListener("canplay", loaded);
    element.addEventListener("error", failed);
  });
}

async function isPcmWave(file: File) {
  const bytes = new DataView(await file.slice(0, 65_536).arrayBuffer());
  for (let offset = 12; offset + 8 <= bytes.byteLength;) {
    const length = bytes.getUint32(offset + 4, true);
    if (bytes.getUint32(offset) === 0x666d7420 && length >= 16 && offset + 24 <= bytes.byteLength) {
      const format = bytes.getUint16(offset + 8, true);
      if (format === 1) return true;
      // WAVE_FORMAT_EXTENSIBLE with the PCM subtype.
      return (
        format === 0xfffe &&
        length >= 40 &&
        offset + 48 <= bytes.byteLength &&
        bytes.getUint32(offset + 32, true) === 1 &&
        bytes.getUint32(offset + 36, true) === 0x00100000 &&
        bytes.getUint32(offset + 40) === 0x800000aa &&
        bytes.getUint32(offset + 44) === 0x00389b71
      );
    }
    offset += 8 + length + (length % 2);
  }
  return false;
}

export async function validateMedium(file: File, kind: Medium["kind"]): Promise<Medium> {
  const max = kind === "logo" ? 2 : 25;
  if (file.size > max * 1024 * 1024) throw new Error(`El archivo supera ${max} MiB.`);
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const header = new TextDecoder("latin1").decode(bytes);
  const riff = header.startsWith("RIFF");
  const wav = riff && header.slice(8) === "WAVE";
  const webp = riff && header.slice(8) === "WEBP";
  const png = bytes[0] === 137 && header.slice(1, 4) === "PNG";
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const mp3 = header.startsWith("ID3") || (bytes[0] === 255 && (bytes[1] & 224) === 224);
  const mime =
    kind === "logo"
      ? png
        ? "image/png"
        : jpeg
          ? "image/jpeg"
          : webp
            ? "image/webp"
            : null
      : wav
        ? "audio/wav"
        : mp3
          ? "audio/mpeg"
          : null;
  if (!mime)
    throw new Error(
      kind === "logo" ? "Elige un PNG, JPEG o WebP válido." : "Elige un MP3 o WAV válido.",
    );

  if (mime === "audio/wav" && !(await isPcmWave(file))) {
    throw new Error("El archivo WAV debe utilizar audio PCM.");
  }

  const blob = file.slice(0, file.size, mime);
  const url = URL.createObjectURL(blob);
  try {
    if (kind === "logo") {
      const image = new Image();
      image.src = url;
      await image.decode().catch(() => {
        throw new Error("No se pudo abrir la imagen.");
      });
      if (
        !image.naturalWidth ||
        !image.naturalHeight ||
        image.naturalWidth > 2048 ||
        image.naturalHeight > 2048
      ) {
        throw new Error("El logo debe medir como máximo 2048 × 2048 píxeles.");
      }
    } else {
      const audio = new Audio();
      audio.preload = "auto";
      const loaded = waitForMedia(audio);
      audio.src = url;
      try {
        await loaded;
      } finally {
        audio.removeAttribute("src");
        audio.load();
      }
    }
    return { id: createId(), name: file.name, kind, blob };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function useObjectUrl(blob: Blob | undefined) {
  const [source, setSource] = useState<{ blob: Blob; url: string }>();
  useEffect(() => {
    if (!blob) {
      // oxlint-disable-next-line react/set-state-in-effect -- Drop the blob reference after its object URL is revoked.
      setSource(undefined);
      return;
    }
    const url = URL.createObjectURL(blob);
    // oxlint-disable-next-line react/set-state-in-effect -- Publish the object URL created for this Blob lifetime.
    setSource({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return source?.blob === blob ? source?.url : undefined;
}

export function useAudio(
  blob: Blob | undefined,
  volume: number,
  loop: boolean,
  onError: (text: string) => void,
) {
  const element = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const source = useObjectUrl(blob);
  useEffect(() => {
    const audio = element.current;
    return () => audio?.pause();
  }, []);
  useEffect(() => {
    if (!element.current) return;
    element.current.volume = volume / 100;
    element.current.loop = loop;
  }, [volume, loop, source]);
  function stop() {
    const audio = element.current;
    if (!audio) return;
    audio.pause();
    if (audio.readyState > 0) audio.currentTime = 0;
  }
  function play() {
    const audio = element.current;
    if (!audio || !source) return;
    const previous = audio.currentSrc;
    void audio.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (audio.currentSrc === previous || audio.currentSrc === source) {
        onError("El audio no se pudo reproducir. Usa Reproducir audio para volver a intentarlo.");
      }
    });
  }
  return {
    element,
    playing,
    setPlaying,
    source,
    play,
    stop,
    pause: () => element.current?.pause(),
  };
}
