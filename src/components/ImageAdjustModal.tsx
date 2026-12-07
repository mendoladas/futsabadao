import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  Move,
  RefreshCcw,
  Check,
  X,
  Crop,
  Sliders,
  Sparkles
} from 'lucide-react';
import { sanitizeImageField } from '../lib/imageCompressor';

interface ImageAdjustModalProps {
  isOpen: boolean;
  imageSrc: string | null;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onConfirm: (adjustedDataUrl: string) => void;
}

export const ImageAdjustModal: React.FC<ImageAdjustModalProps> = ({
  isOpen,
  imageSrc,
  title = 'Ajustar Foto de Perfil',
  subtitle = 'Aproxime, afaste ou arraste a imagem para enquadrar seu rosto com perfeição',
  onClose,
  onConfirm
}) => {
  const [zoom, setZoom] = useState<number>(1.0);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [rotation, setRotation] = useState<number>(0);
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Interaction tracking refs
  const isDraggingRef = useRef<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const panStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const initialTouchDistRef = useRef<number | null>(null);
  const initialTouchZoomRef = useRef<number>(1.0);

  // Constants (exporta em 512x512 de alta definição)
  const CANVAS_SIZE = 300;
  const CROP_DIAMETER = 240;
  const OUTPUT_SIZE = 512;

  // Load image whenever imageSrc changes
  useEffect(() => {
    if (!isOpen || !imageSrc) {
      setImageLoaded(false);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      setImageLoaded(true);
      // Reset transformations
      setZoom(1.0);
      setPan({ x: 0, y: 0 });
      setRotation(0);
    };
    img.onerror = (err) => {
      console.error('Falha ao carregar imagem para ajuste:', err);
      setImageLoaded(false);
    };
    img.src = imageSrc;
  }, [isOpen, imageSrc]);

  // Compute base cover scale
  const getBaseScale = useCallback(() => {
    if (!imgRef.current) return 1;
    const { naturalWidth, naturalHeight } = imgRef.current;
    if (!naturalWidth || !naturalHeight) return 1;

    // Account for 90 or 270 degree rotation
    const isSideways = rotation % 180 !== 0;
    const w = isSideways ? naturalHeight : naturalWidth;
    const h = isSideways ? naturalWidth : naturalHeight;

    // Scale so that it covers the crop diameter
    return Math.max(CROP_DIAMETER / w, CROP_DIAMETER / h);
  }, [rotation]);

  // Redraw preview canvas
  const drawPreview = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imgRef.current || !imageLoaded) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = CANVAS_SIZE * dpr;
    canvas.height = CANVAS_SIZE * dpr;
    ctx.scale(dpr, dpr);

    const centerX = CANVAS_SIZE / 2;
    const centerY = CANVAS_SIZE / 2;
    const radius = CROP_DIAMETER / 2;

    // 1. Clear background
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.fillStyle = '#0c0a09'; // stone-950
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // 2. Draw transformed image
    ctx.save();
    ctx.translate(centerX + pan.x, centerY + pan.y);
    ctx.rotate((rotation * Math.PI) / 180);

    const baseScale = getBaseScale();
    const effectiveScale = baseScale * zoom;
    ctx.scale(effectiveScale, effectiveScale);

    ctx.drawImage(
      imgRef.current,
      -imgRef.current.naturalWidth / 2,
      -imgRef.current.naturalHeight / 2
    );
    ctx.restore();

    // 3. Draw darkened mask outside the crop circle
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.beginPath();
    ctx.rect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2, true);
    ctx.fill();
    ctx.restore();

    // 4. Subtle grid lines inside crop circle for alignment (Rule of Thirds / Face Guides)
    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.clip();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    // Horizontal thirds
    ctx.beginPath();
    ctx.moveTo(centerX - radius, centerY - radius / 3);
    ctx.lineTo(centerX + radius, centerY - radius / 3);
    ctx.moveTo(centerX - radius, centerY + radius / 3);
    ctx.lineTo(centerX + radius, centerY + radius / 3);
    // Vertical thirds
    ctx.moveTo(centerX - radius / 3, centerY - radius);
    ctx.lineTo(centerX - radius / 3, centerY + radius);
    ctx.moveTo(centerX + radius / 3, centerY - radius);
    ctx.lineTo(centerX + radius / 3, centerY + radius);
    ctx.stroke();

    // Subtle center marker
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)'; // amber-400
    ctx.beginPath();
    ctx.moveTo(centerX - 8, centerY);
    ctx.lineTo(centerX + 8, centerY);
    ctx.moveTo(centerX, centerY - 8);
    ctx.lineTo(centerX, centerY + 8);
    ctx.stroke();

    ctx.restore();

    // 5. Crop circle boundary ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#f59e0b'; // amber-500
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'rgba(245, 158, 11, 0.5)';
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.restore();
  }, [imageLoaded, zoom, pan, rotation, getBaseScale]);

  // Draw whenever transforms change
  useEffect(() => {
    drawPreview();
  }, [drawPreview]);

  // Pointer / Mouse drag handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!imageLoaded) return;
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.setPointerCapture(e.pointerId);
    }
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    panStartRef.current = { ...pan };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - dragStartRef.current.x;
    const deltaY = e.clientY - dragStartRef.current.y;
    setPan({
      x: panStartRef.current.x + deltaX,
      y: panStartRef.current.y + deltaY
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDraggingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  };

  // Wheel zoom handler
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const zoomStep = e.deltaY < 0 ? 0.08 : -0.08;
    setZoom((prev) => Math.min(3.5, Math.max(1.0, Number((prev + zoomStep).toFixed(2)))));
  };

  // Mobile pinch-to-zoom
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      initialTouchDistRef.current = dist;
      initialTouchZoomRef.current = zoom;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2 && initialTouchDistRef.current !== null) {
      e.preventDefault();
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const ratio = dist / initialTouchDistRef.current;
      const newZoom = Math.min(3.5, Math.max(1.0, initialTouchZoomRef.current * ratio));
      setZoom(Number(newZoom.toFixed(2)));
    }
  };

  const handleTouchEnd = () => {
    initialTouchDistRef.current = null;
  };

  // Quick Action Buttons
  const handleZoomIn = () => {
    setZoom((prev) => Math.min(3.5, Number((prev + 0.2).toFixed(2))));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(1.0, Number((prev - 0.2).toFixed(2))));
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleReset = () => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
    setRotation(0);
  };

  // Confirm and Export
  const handleConfirmCrop = async () => {
    if (!imgRef.current || !imageLoaded || isExporting) return;
    setIsExporting(true);

    try {
      const outputCanvas = document.createElement('canvas');
      outputCanvas.width = OUTPUT_SIZE;
      outputCanvas.height = OUTPUT_SIZE;
      const ctx = outputCanvas.getContext('2d');

      if (!ctx) {
        throw new Error('Falha ao instanciar canvas de exportação');
      }

      // Fill white/transparent background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

      // Ratio from crop preview diameter to final output
      const scaleMultiplier = OUTPUT_SIZE / CROP_DIAMETER;

      ctx.save();
      // Translate to output center plus proportional user pan
      ctx.translate(
        OUTPUT_SIZE / 2 + pan.x * scaleMultiplier,
        OUTPUT_SIZE / 2 + pan.y * scaleMultiplier
      );
      ctx.rotate((rotation * Math.PI) / 180);

      const baseScale = getBaseScale();
      const effectiveScale = baseScale * zoom * scaleMultiplier;
      ctx.scale(effectiveScale, effectiveScale);

      ctx.drawImage(
        imgRef.current,
        -imgRef.current.naturalWidth / 2,
        -imgRef.current.naturalHeight / 2
      );
      ctx.restore();

      const rawDataUrl = outputCanvas.toDataURL('image/jpeg', 0.88);

      // Limpeza & compressão garantida em 512x512 sem perda de nitidez
      const sanitized = await sanitizeImageField(rawDataUrl, 512, 512, 0.86);
      onConfirm(sanitized || rawDataUrl);
      onClose();
    } catch (err) {
      console.error('Erro ao recortar imagem:', err);
    } finally {
      setIsExporting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-md bg-gradient-to-b from-stone-900 via-stone-950 to-black border-2 border-amber-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col gap-4 text-white">
        
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
              <Crop className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base sm:text-lg font-black uppercase text-amber-200 tracking-wide">
                {title}
              </h3>
              <p className="text-[11px] text-stone-400 line-clamp-1">
                {subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Viewport Canvas */}
        <div className="relative flex flex-col items-center justify-center bg-stone-950 rounded-2xl border border-white/10 p-2 overflow-hidden shadow-inner select-none">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{ width: CANVAS_SIZE, height: CANVAS_SIZE }}
            className="cursor-grab active:cursor-grabbing touch-none rounded-xl"
          />

          {/* Quick instructions floating badge */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-amber-400/30 text-[10px] text-amber-200 font-bold flex items-center gap-1.5 pointer-events-none shadow-lg">
            <Move className="w-3 h-3 text-amber-400 animate-pulse" />
            <span>Arraste para mover • Ajuste o zoom abaixo</span>
          </div>
        </div>

        {/* Proximity / Zoom Slider Controls */}
        <div className="space-y-3 px-1">
          <div className="flex items-center justify-between text-xs font-bold text-stone-300">
            <span className="flex items-center gap-1.5 text-amber-300 text-[11px] uppercase tracking-wider">
              <Sliders className="w-3.5 h-3.5 text-amber-400" />
              Proximidade / Tamanho (Zoom)
            </span>
            <span className="font-mono text-amber-400 text-xs px-2 py-0.5 rounded-md bg-amber-400/10 border border-amber-400/20">
              {zoom.toFixed(1)}x
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 1.0}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-95"
              title="Afastar (-)"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <input
              type="range"
              min="1.0"
              max="3.5"
              step="0.05"
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="flex-1 h-2 bg-stone-800 rounded-lg appearance-none cursor-pointer accent-amber-400 focus:outline-none"
            />

            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 3.5}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-95"
              title="Aproximar (+)"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          {/* Secondary Adjustment Tools (Rotate, Center Reset) */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleRotate}
              className="flex-1 py-1.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              title="Girar 90 graus"
            >
              <RotateCw className="w-3.5 h-3.5 text-amber-400" />
              <span>Girar 90° ({rotation}°)</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="flex-1 py-1.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              title="Centralizar e redefinir zoom"
            >
              <RefreshCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>Centralizar</span>
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="flex-1 py-2.5 px-4 rounded-xl font-bold bg-white/5 hover:bg-white/10 text-stone-300 border border-white/10 transition-colors text-xs uppercase"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleConfirmCrop}
            disabled={isExporting || !imageLoaded}
            className="flex-[2] py-2.5 px-4 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:brightness-110 text-stone-950 shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            {isExporting ? (
              <>
                <RefreshCcw className="w-4 h-4 animate-spin text-stone-950" />
                <span>Aplicando Enquadramento...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Salvar Foto Enquadrada</span>
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};
