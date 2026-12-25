// Safari anterior a 16.4 no tiene OffscreenCanvas: un <canvas> suelto hace lo mismo.
if (typeof OffscreenCanvas === 'undefined') (globalThis as Record<string, unknown>).OffscreenCanvas = function (width: number, height: number) {
  const c = Object.assign(document.createElement('canvas'), { width, height });
  return Object.assign(c, { convertToBlob: (o?: ImageEncodeOptions) => new Promise<Blob>((r, x) => c.toBlob(b => (b ? r(b) : x(new Error('No se pudo crear la imagen.'))), o?.type, o?.quality)) });
};
export {};
