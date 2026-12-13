import { useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';

const MAX_SIDE = 1200;

/** Shrinks the picture in the browser so it stays small enough to store (~100-250 KB). */
function toResizedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Could not process this image'));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read this image'));
    };
    img.src = objectUrl;
  });
}

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function ImageUploadField({ label, value, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/')) return setError('Please choose an image file.');
    if (file.size > 8 * 1024 * 1024) return setError('Image must be under 8 MB.');
    try {
      onChange(await toResizedDataUrl(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    }
  };

  return (
    <div className="space-y-2">
      <span className="block text-sm font-semibold">{label}</span>
      {value && (
        <img src={value} alt="" className="h-32 w-full rounded-md border border-slate-900 object-cover" />
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => input.current?.click()}>
          {value ? 'Change image' : 'Upload image'}
        </Button>
        {value && (
          <Button variant="secondary" onClick={() => onChange('')}>
            Remove
          </Button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-indigo-700">{error}</p>}
    </div>
  );
}