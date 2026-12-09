import { useState } from 'react';
import imageIndex from 'virtual:question-images';
import { useLanguage } from '../../context/LanguageContext';

function QuestionImage({ path, alt, unavailable }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <p className="rounded-xl bg-slate-50 p-3 text-xs text-[#6C7B90]">
        {unavailable}
      </p>
    );
  }

  const src = import.meta.env.BASE_URL + path;
  return (
    <a href={src} target="_blank" rel="noopener noreferrer" className="vial-image-frame block w-fit min-w-0 max-w-full overflow-hidden rounded-xl">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="block h-auto w-auto max-h-80 max-w-full object-contain"
      />
    </a>
  );
}

export default function QuestionImages({ number }) {
  const { tr } = useLanguage();
  const images = imageIndex[number] || [];
  if (!images.length) return null;

  return (
    <div className={`mt-4 grid min-w-0 justify-items-center gap-3 ${images.length > 1 ? 'sm:grid-cols-2' : ''}`}>
      {images.map((path, i) => (
        <QuestionImage
          key={path}
          path={path}
          alt={tr(`Ilustración de la pregunta (${i + 1}/${images.length})`, `Question illustration (${i + 1}/${images.length})`)}
          unavailable={tr('Imagen no disponible.', 'Image unavailable.')}
        />
      ))}
    </div>
  );
}
