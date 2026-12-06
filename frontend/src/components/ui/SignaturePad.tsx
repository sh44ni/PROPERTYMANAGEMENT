'use client';

import { useState, useRef, useEffect } from 'react';
import { Pen, Upload } from 'lucide-react';
import styles from './SignaturePad.module.css';

interface SignaturePadProps {
  value?: string | null;
  onChange: (base64: string | null) => void;
  label?: string;
}

export function SignaturePad({ value, onChange, label }: SignaturePadProps) {
  const [tab, setTab] = useState<'draw' | 'upload'>('draw');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const lastPos = useRef<{ x: number; y: number } | null>(null);

  // Init canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = '#f5f5f5';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, [tab]);

  const getPos = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ('touches' in e) {
      const t = e.touches[0];
      return { x: (t.clientX - rect.left) * scaleX, y: (t.clientY - rect.top) * scaleY };
    }
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();
    isDrawing.current = true;
    lastPos.current = getPos(e, canvas);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();
    const ctx = canvas.getContext('2d');
    if (!ctx || !lastPos.current) return;
    const pos = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastPos.current = pos;
  };

  const stopDraw = () => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    lastPos.current = null;
    const canvas = canvasRef.current;
    if (canvas) onChange(canvas.toDataURL('image/png'));
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    onChange(null);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => onChange(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  return (
    <div className={styles.wrapper}>
      {label && <span className={styles.label}>{label}</span>}

      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          type="button"
          className={`${styles.tab} ${tab === 'draw' ? styles.active : ''}`}
          onClick={() => setTab('draw')}
        >
          <Pen size={13} /> Draw
        </button>
        <button
          type="button"
          className={`${styles.tab} ${tab === 'upload' ? styles.active : ''}`}
          onClick={() => setTab('upload')}
        >
          <Upload size={13} /> Upload
        </button>
      </div>

      {tab === 'draw' ? (
        <div className={styles.canvasWrapper}>
          <canvas
            ref={canvasRef}
            width={500}
            height={160}
            className={styles.canvas}
            onMouseDown={startDraw}
            onMouseMove={draw}
            onMouseUp={stopDraw}
            onMouseLeave={stopDraw}
            onTouchStart={startDraw}
            onTouchMove={draw}
            onTouchEnd={stopDraw}
          />
          <button type="button" className={styles.clearBtn} onClick={clear}>
            Clear
          </button>
        </div>
      ) : (
        <div className={styles.uploadArea}>
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={handleUpload}
            className={styles.fileInput}
            id="sig-upload"
          />
          <label htmlFor="sig-upload" className={styles.uploadLabel}>
            <Upload size={20} />
            <span>Click to upload signature image</span>
          </label>
          {value && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="Signature" className={styles.preview} />
          )}
        </div>
      )}
    </div>
  );
}
