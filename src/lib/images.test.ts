import { compressImage, fitWithin, ImageError, MAX_UPLOAD_BYTES } from './images.ts';

describe('fitWithin', () => {
  it('scales the longest side down and never up', () => {
    expect(fitWithin(1600, 1200, 800)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(600, 2400, 800)).toEqual({ width: 200, height: 800 });
    expect(fitWithin(300, 200, 800)).toEqual({ width: 300, height: 200 });
  });
});

describe('compressImage', () => {
  it('rejects non-images and huge files before decoding', async () => {
    await expect(compressImage(new Blob(['hi'], { type: 'text/plain' }))).rejects.toThrow(ImageError);
    const huge = { type: 'image/png', size: MAX_UPLOAD_BYTES + 1 } as Blob;
    await expect(compressImage(huge)).rejects.toThrow('too large');
  });
});
