'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  X, Download, RotateCw, ChevronLeft, ChevronRight,
  Maximize2, Minimize2
} from 'lucide-react';
import { buildImageUrl } from '@/lib/utils';
import styles from './ImageViewer.module.css';

export interface ImageViewerProps {
  open: boolean;
  onClose: () => void;
  images: string[];
  initialIndex?: number;
  title?: string;
}

export function ImageViewer({
  open,
  onClose,
  images,
  initialIndex = 0,
  title,
}: ImageViewerProps) {
  if (!open || !images.length) return null;

  return (
    <ImageViewerContent
      key={initialIndex}
      onClose={onClose}
      images={images}
      initialIndex={initialIndex}
      title={title}
    />
  );
}

function ImageViewerContent({
  onClose,
  images,
  initialIndex = 0,
  title,
}: Omit<ImageViewerProps, 'open'>) {
  const [currentIndex, setCurrentIndex] = useState(() =>
    Math.min(Math.max(0, initialIndex), Math.max(0, images.length - 1))
  );
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const touchDistRef = useRef<number | null>(null);

  const resetTransform = useCallback(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
    setRotation(0);
  }, []);

  const handlePrev = useCallback(() => {
    if (images.length <= 1) return;
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
    resetTransform();
  }, [images.length, resetTransform]);

  const handleNext = useCallback(() => {
    if (images.length <= 1) return;
    setCurrentIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
    resetTransform();
  }, [images.length, resetTransform]);

  const handleRotate = useCallback(() => {
    setRotation((prev) => (prev + 90) % 360);
  }, []);

  // Lock body scroll when viewer is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  // Keyboard navigation & Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'r' || e.key === 'R') {
        handleRotate();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, handlePrev, handleNext, handleRotate]);

  const currentImageRaw = images[currentIndex] || '';
  const currentImageUrl = buildImageUrl(currentImageRaw);

  // Wheel Zoom Gesture
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 0.2 : -0.2;
    setScale((prevScale) => {
      const nextScale = Math.min(Math.max(1, prevScale + zoomFactor), 5);
      if (nextScale === 1) {
        setPosition({ x: 0, y: 0 });
      }
      return Number(nextScale.toFixed(2));
    });
  };

  // Double Click / Double Tap Toggle Zoom
  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (scale > 1) {
      resetTransform();
    } else {
      setScale(2.5);
    }
  };

  // Mouse Pan / Drag Gestures
  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale <= 1) return;
    e.preventDefault();
    setIsDragging(true);
    setDragStart({
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || scale <= 1) return;
    e.preventDefault();
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch Pinch Gestures
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      touchDistRef.current = dist;
    } else if (e.touches.length === 1 && scale > 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - position.x,
        y: e.touches[0].clientY - position.y,
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && touchDistRef.current !== null) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const factor = dist / touchDistRef.current;
      setScale((prev) => Math.min(Math.max(1, prev * (factor > 1 ? 1.05 : 0.95)), 5));
      touchDistRef.current = dist;
    } else if (e.touches.length === 1 && isDragging && scale > 1) {
      setPosition({
        x: e.touches[0].clientX - dragStart.x,
        y: e.touches[0].clientY - dragStart.y,
      });
    }
  };

  const handleTouchEnd = () => {
    touchDistRef.current = null;
    setIsDragging(false);
  };

  // Fullscreen Toggle
  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  // Download Image
  const handleDownload = async () => {
    try {
      const response = await fetch(currentImageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const fileName =
        currentImageRaw.split('/').pop() ||
        `photo_${currentIndex + 1}.jpg`;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      // Fallback: direct download open
      window.open(currentImageUrl, '_blank');
    }
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      {/* ── Top Bar Controls ── */}
      <div className={styles.topBar} onClick={(e) => e.stopPropagation()}>
        <div className={styles.titleArea}>
          {images.length > 1 && (
            <span className={styles.counter}>
              {currentIndex + 1} / {images.length}
            </span>
          )}
          {title && <span className={styles.titleText}>{title}</span>}
        </div>

        <div className={styles.actions}>
          {/* Zoom reset pill */}
          <button
            type="button"
            className={styles.zoomPill}
            onClick={resetTransform}
            title="Reset Zoom & Pan"
          >
            {Math.round(scale * 100)}%
          </button>

          {/* Rotate */}
          <button
            type="button"
            className={styles.actionBtn}
            onClick={handleRotate}
            title="Rotate 90° (R)"
          >
            <RotateCw size={17} />
          </button>

          {/* Download */}
          <button
            type="button"
            className={styles.actionBtn}
            onClick={handleDownload}
            title="Download Image"
          >
            <Download size={17} />
          </button>

          {/* Fullscreen */}
          <button
            type="button"
            className={styles.actionBtn}
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>

          {/* Close */}
          <button
            type="button"
            className={styles.actionBtn}
            onClick={onClose}
            title="Close (Esc)"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* ── Main Viewport with Gesture Interactions ── */}
      <div
        className={styles.viewport}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className={`${styles.imageContainer} ${
            scale > 1 ? (isDragging ? styles.cursorGrabbing : styles.cursorGrab) : styles.cursorZoomIn
          }`}
          style={{
            transform: `translate3d(${position.x}px, ${position.y}px, 0) scale(${scale}) rotate(${rotation}deg)`,
          }}
          onDoubleClick={handleDoubleClick}
          onClick={(e) => e.stopPropagation()}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={currentImageUrl}
            alt={title || `Photo ${currentIndex + 1}`}
            className={styles.image}
            draggable={false}
          />
        </div>
      </div>

      {/* ── Side Navigation Arrows (if multiple images) ── */}
      {images.length > 1 && (
        <>
          <button
            type="button"
            className={`${styles.navBtn} ${styles.navBtnPrev}`}
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            title="Previous Photo (Left Arrow)"
          >
            <ChevronLeft size={26} />
          </button>

          <button
            type="button"
            className={`${styles.navBtn} ${styles.navBtnNext}`}
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            title="Next Photo (Right Arrow)"
          >
            <ChevronRight size={26} />
          </button>
        </>
      )}

      {/* ── Bottom Thumbnail Strip (if multiple images) ── */}
      {images.length > 1 && (
        <div className={styles.thumbStrip} onClick={(e) => e.stopPropagation()}>
          {images.map((img, idx) => (
            <div
              key={idx}
              className={`${styles.thumbItem} ${
                idx === currentIndex ? styles.thumbItemActive : ''
              }`}
              onClick={() => {
                setCurrentIndex(idx);
                resetTransform();
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={buildImageUrl(img)}
                alt={`Thumbnail ${idx + 1}`}
                className={styles.thumbImg}
              />
            </div>
          ))}
        </div>
      )}

      {/* Subtle gesture hint */}
      <div className={styles.hintOverlay}>
        Scroll to Zoom • Drag to Pan • Double-click to Toggle 2.5x
      </div>
    </div>
  );
}
