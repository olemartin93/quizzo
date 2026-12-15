import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ImagePicker } from './ImagePicker.tsx';
import * as search from '../lib/imageSearch.ts';
import * as images from '../lib/images.ts';
import type { ImageResult } from '../lib/imageSearch.ts';

const result: ImageResult = {
  id: 'wikimedia:1',
  provider: 'wikimedia',
  title: 'Tour Eiffel',
  thumbnail: 'https://upload.wikimedia.org/thumb.jpg',
  downloadUrls: ['https://upload.wikimedia.org/thumb.jpg', 'https://upload.wikimedia.org/full.jpg'],
  author: 'Ann Example',
  license: 'CC BY-SA 4.0',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:Tour_Eiffel.jpg',
};

describe('ImagePicker', () => {
  it('searches (with fallback note), downloads the pick and keeps the credit', async () => {
    const searchSpy = vi
      .spyOn(search, 'searchImages')
      .mockResolvedValue({ provider: 'wikimedia', results: [result], fallbackReason: 'Openverse: The free search limit has been reached for now.' });
    vi.spyOn(images, 'downloadImage').mockResolvedValue('data:image/webp;base64,AAAA');
    const onPick = vi.fn();
    render(<ImagePicker initialQuery="Eiffel Tower" onPick={onPick} onClose={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(searchSpy).toHaveBeenCalledWith('Eiffel Tower', 'openverse', 1, expect.any(AbortSignal));
    expect(await screen.findByText(/Showing Wikimedia Commons results instead/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Use image: Tour Eiffel' }));
    await waitFor(() =>
      expect(onPick).toHaveBeenCalledWith({
        src: 'data:image/webp;base64,AAAA',
        alt: 'Tour Eiffel',
        credit: { author: 'Ann Example', license: 'CC BY-SA 4.0', provider: 'Wikimedia Commons', sourceUrl: result.sourceUrl },
      }),
    );
  });

  it('links the image when its host blocks downloads', async () => {
    vi.spyOn(search, 'searchImages').mockResolvedValue({ provider: 'wikimedia', results: [result], fallbackReason: null });
    vi.spyOn(images, 'downloadImage').mockRejectedValue(new TypeError('CORS'));
    const onPick = vi.fn();
    render(<ImagePicker initialQuery="tower" onPick={onPick} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Use image: Tour Eiffel' }));
    await waitFor(() => expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ src: 'https://upload.wikimedia.org/full.jpg' })));
  });

  it('shows search errors', async () => {
    vi.spyOn(search, 'searchImages').mockRejectedValue(new search.ImageSearchError('Both are down.'));
    render(<ImagePicker initialQuery="tower" onPick={vi.fn()} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Both are down.');
  });

  it('uploads a file', async () => {
    vi.spyOn(images, 'compressImage').mockResolvedValue('data:image/webp;base64,BBBB');
    const onPick = vi.fn();
    render(<ImagePicker onPick={onPick} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('tab', { name: '📁 Upload' }));
    await userEvent.upload(screen.getByLabelText('Upload image'), new File(['x'], 'my_cat-photo.png', { type: 'image/png' }));
    await waitFor(() => expect(onPick).toHaveBeenCalledWith({ src: 'data:image/webp;base64,BBBB', alt: 'my cat photo', credit: null }));
  });

  it('closes on Escape', async () => {
    const onClose = vi.fn();
    render(<ImagePicker onPick={vi.fn()} onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
