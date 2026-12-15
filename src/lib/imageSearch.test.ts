import { htmlToText, openverseUrl, parseOpenverse, parseWikimedia, searchImages, wikimediaUrl, ImageSearchError } from './imageSearch.ts';

// Trimmed-down responses in the documented shapes of both APIs.
const openverseResponse = {
  result_count: 2,
  page_count: 1,
  results: [
    {
      id: 'abc-123',
      title: 'Eiffel Tower at dusk',
      url: 'https://live.staticflickr.com/1/eiffel.jpg',
      thumbnail: 'https://api.openverse.org/v1/images/abc-123/thumb/',
      creator: 'Jane Doe',
      license: 'by',
      license_version: '2.0',
      foreign_landing_url: 'https://www.flickr.com/photos/jane/1',
      mature: false,
    },
    { id: 'cc0-1', title: 'Public domain tower', url: 'https://example.org/t.jpg', thumbnail: '', creator: '', license: 'cc0', license_version: '1.0' },
    { id: 'bad', url: 'javascript:alert(1)', thumbnail: 'http://insecure.example/x.jpg' },
    'garbage',
  ],
};

const wikimediaResponse = {
  batchcomplete: true,
  query: {
    pages: [
      {
        pageid: 2,
        title: 'File:Second.png',
        index: 2,
        imageinfo: [{ url: 'https://upload.wikimedia.org/second.png', thumburl: 'https://upload.wikimedia.org/thumb/second.png', descriptionurl: 'https://commons.wikimedia.org/wiki/File:Second.png', extmetadata: {} }],
      },
      {
        pageid: 1,
        title: 'File:Tour Eiffel.jpg',
        index: 1,
        imageinfo: [
          {
            url: 'https://upload.wikimedia.org/eiffel.jpg',
            thumburl: 'https://upload.wikimedia.org/thumb/eiffel.jpg/800px-eiffel.jpg',
            descriptionurl: 'https://commons.wikimedia.org/wiki/File:Tour_Eiffel.jpg',
            extmetadata: {
              Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:Ann">Ann <b>Example</b></a><script>alert(1)</script>' },
              LicenseShortName: { value: 'CC BY-SA 4.0' },
              ObjectName: { value: 'Tour Eiffel' },
            },
          },
        ],
      },
    ],
  },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('parseOpenverse', () => {
  it('maps results and keeps only safe https URLs', () => {
    const results = parseOpenverse(openverseResponse);
    expect(results).toEqual([
      {
        id: 'openverse:abc-123',
        provider: 'openverse',
        title: 'Eiffel Tower at dusk',
        thumbnail: 'https://api.openverse.org/v1/images/abc-123/thumb/',
        downloadUrls: ['https://api.openverse.org/v1/images/abc-123/thumb/', 'https://live.staticflickr.com/1/eiffel.jpg'],
        author: 'Jane Doe',
        license: 'CC BY 2.0',
        sourceUrl: 'https://www.flickr.com/photos/jane/1',
      },
      expect.objectContaining({ id: 'openverse:cc0-1', license: 'CC0', thumbnail: 'https://example.org/t.jpg', downloadUrls: ['https://example.org/t.jpg'] }),
    ]);
  });

  it('rejects unexpected payloads', () => {
    expect(() => parseOpenverse({ detail: 'rate limited' })).toThrow(ImageSearchError);
  });
});

describe('parseWikimedia', () => {
  it('orders by search rank and turns author HTML into plain text', () => {
    const results = parseWikimedia(wikimediaResponse);
    expect(results.map((r) => r.title)).toEqual(['Tour Eiffel', 'Second']);
    expect(results[0]).toMatchObject({
      id: 'wikimedia:1',
      author: 'Ann Example',
      license: 'CC BY-SA 4.0',
      thumbnail: 'https://upload.wikimedia.org/thumb/eiffel.jpg/800px-eiffel.jpg',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Tour_Eiffel.jpg',
    });
  });

  it('treats a response without hits as empty', () => {
    expect(parseWikimedia({ batchcomplete: true })).toEqual([]);
  });
});

describe('htmlToText', () => {
  it('never executes or keeps markup', () => {
    expect(htmlToText('<img src=x onerror=alert(1)>Hi <i>there</i>')).toBe('Hi there');
  });
});

describe('request URLs', () => {
  it('filters mature content on Openverse and asks Wikimedia for bitmaps with CORS', () => {
    const ov = new URL(openverseUrl('cats & dogs', 2));
    expect(ov.searchParams.get('q')).toBe('cats & dogs');
    expect(ov.searchParams.get('mature')).toBe('false');
    expect(ov.searchParams.get('page')).toBe('2');
    const wm = new URL(wikimediaUrl('cats'));
    expect(wm.searchParams.get('origin')).toBe('*');
    expect(wm.searchParams.get('gsrsearch')).toBe('filetype:bitmap cats');
  });
});

describe('searchImages', () => {
  it('uses the preferred provider', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(openverseResponse));
    const outcome = await searchImages('eiffel tower');
    expect(outcome.provider).toBe('openverse');
    expect(outcome.fallbackReason).toBeNull();
    expect(outcome.results).toHaveLength(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('api.openverse.org');
  });

  it('falls back to Wikimedia when Openverse is rate limited', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) =>
      String(input).includes('openverse') ? jsonResponse({ detail: 'Request was throttled.' }, 429) : jsonResponse(wikimediaResponse),
    );
    const outcome = await searchImages('eiffel tower');
    expect(outcome.provider).toBe('wikimedia');
    expect(outcome.fallbackReason).toBe('Openverse: The free search limit has been reached for now.');
    expect(outcome.results[0]?.title).toBe('Tour Eiffel');
  });

  it('explains when both providers fail', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(searchImages('x')).rejects.toThrow(/unreachable.*Wikimedia Commons is unavailable too/);
  });

  it('does nothing for an empty query', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    expect((await searchImages('   ')).results).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
