import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInvitation, editInvitationPath, updateInvitation } from './ceremony-invitations';

const input = {
  groomName: 'Abebe',
  brideName: 'Aster',
  ceremonyDate: '2027-01-09',
  ceremonyTime: '10:00',
  venueName: 'St. Mary Church',
  venueAddress: '',
  message: '',
  language: 'en',
  timeZone: 'Africa/Addis_Ababa',
} as const;

function stubApi(): ReturnType<typeof vi.fn> {
  const fetchSpy = vi
    .fn()
    .mockResolvedValue(
      new Response('{}', { status: 201, headers: { 'Content-Type': 'application/json' } }),
    );
  vi.stubGlobal('fetch', fetchSpy);
  return fetchSpy;
}

describe('createInvitation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the fields as JSON when the couple chose no photo', async () => {
    const fetchSpy = stubApi();

    await createInvitation(input);

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/weddings');
    expect(JSON.parse(init.body as string)).toEqual(input);
    expect(init.headers).toBeInstanceOf(Headers);
    expect((init.headers as Headers).get('Content-Type')).toBe('application/json');
  });

  it('sends the fields and the photo together, as one form', async () => {
    const fetchSpy = stubApi();
    const photo = new File(['a photo'], 'us.jpg', { type: 'image/jpeg' });

    await createInvitation(input, photo);

    const init = fetchSpy.mock.calls[0][1] as RequestInit;
    expect(init.body).toBeInstanceOf(FormData);
    const form = init.body as FormData;
    expect(form.get('groomName')).toBe('Abebe');
    // Fields the couple left empty are sent too, so the API reads the same thing as with JSON.
    expect(form.get('message')).toBe('');
    expect(form.get('photo')).toBe(photo);
  });

  it('serializes chosen card colors as JSON in multipart form submissions', async () => {
    const fetchSpy = stubApi();
    const photo = new File(['a photo'], 'us.jpg', { type: 'image/jpeg' });
    const colors = {
      preset: 'custom',
      cardColor: '#102030',
      accentColor: '#d4af37',
      textColor: '#ffffff',
    };

    await createInvitation({ ...input, colors }, photo);

    const form = fetchSpy.mock.calls[0][1].body as FormData;
    expect(form.get('colors')).toBe(JSON.stringify(colors));
  });
});

describe('updateInvitation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends PATCH to the invitation slug endpoint', async () => {
    const fetchSpy = stubApi();

    await updateInvitation('demo', 'abebe-aster-abc234', { ...input, removePhoto: true });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/weddings/demo/abebe-aster-abc234');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({ ...input, removePhoto: true });
  });
});

describe('editInvitationPath', () => {
  it('builds the edit route for an invitation', () => {
    expect(editInvitationPath({ organizationSlug: 'demo', slug: 'abebe-aster-abc234' })).toBe(
      '/edit/demo/abebe-aster-abc234',
    );
  });
});
