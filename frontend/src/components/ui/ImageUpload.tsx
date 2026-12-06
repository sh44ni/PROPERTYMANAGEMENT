'use client';

import { useState, useRef, type ChangeEvent } from 'react';
import { UploadCloud, X } from 'lucide-react';
import { apiUpload } from '@/lib/apiFetch';
import { buildImageUrl } from '@/lib/utils';
import styles from './ImageUpload.module.css';

interface ImageUploadProps {
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
  label?: string;
  accept?: string;
  maxSizeMB?: number;
}

export function ImageUpload({
  value = [],
  onChange,
  max = 10,
  label,
  accept = 'image/*,.heic,.heif',
  maxSizeMB = 10,
}: ImageUploadProps) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: File[]) => {
    setError(null);
    const valid = files.filter((f) => {
      if (f.size > maxSizeMB * 1024 * 1024) {
        setError(`File "${f.name}" exceeds ${maxSizeMB}MB limit`);
        return false;
      }
      return true;
    });
    if (!valid.length) return;
    if (value.length + valid.length > max) {
      setError(`Maximum ${max} images allowed`);
      return;
    }

    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of valid) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await apiUpload<{ url: string }>('/storage/upload', fd);
        uploaded.push(res.url);
      }
      onChange([...value, ...uploaded]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(Array.from(e.dataTransfer.files));
  };

  const handleRemove = (url: string) => {
    onChange(value.filter((u) => u !== url));
  };

  return (
    <div className={styles.wrapper}>
      {label && <span className={styles.label}>{label}</span>}

      {/* Zone */}
      {value.length < max && (
        <div
          className={`${styles.zone} ${dragging ? styles.dragging : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={accept}
            className={styles.hidden}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              if (e.target.files) handleFiles(Array.from(e.target.files));
              e.target.value = '';
            }}
          />
          {uploading ? (
            <div className={styles.uploading}>
              <div className={styles.progressBar} />
              <span style={{ color: 'var(--color-text-2)', fontSize: '13px' }}>Uploading...</span>
            </div>
          ) : (
            <>
              <UploadCloud size={28} style={{ color: 'var(--color-text-muted)' }} />
              <span style={{ fontSize: '13px', color: 'var(--color-text-2)' }}>
                Drag &amp; drop or <span style={{ color: 'var(--color-primary)' }}>click to browse</span>
              </span>
              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                Max {maxSizeMB}MB per file · {max} images max
              </span>
            </>
          )}
        </div>
      )}

      {/* Error */}
      {error && <p className={styles.error}>{error}</p>}

      {/* Preview Grid */}
      {value.length > 0 && (
        <div className={styles.grid}>
          {value.map((url) => (
            <div key={url} className={styles.thumb}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={buildImageUrl(url)} alt="preview" className={styles.img} />
              <button
                type="button"
                className={styles.removeBtn}
                onClick={() => handleRemove(url)}
                aria-label="Remove image"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
