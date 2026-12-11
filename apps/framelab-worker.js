// FrameLab: tracciamento vettoriale (ImageTracer) fuori dal thread principale,
// così l'interfaccia resta fluida anche con immagini grandi.
importScripts('../vendor/imagetracerjs/imagetracer.js');

self.onmessage = (e) => {
    const { id, imgData, options } = e.data || {};
    try {
        const svg = self.ImageTracer.imagedataToSVG(imgData, options);
        self.postMessage({ id, svg });
    } catch (error) {
        self.postMessage({ id, error: String(error && error.message || error) });
    }
};
