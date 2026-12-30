import { CommercialApiService } from './commercial-api.service';

describe('CommercialApiService', () => {
  it('limita la sesión de Pages a peticiones administrativas de esta visita', async () => {
    const api = new CommercialApiService();
    const calls = spyOn(window, 'fetch').and.callFake(async (input) =>
      new Response(JSON.stringify(String(input).endsWith('/auth/login')
        ? { accessToken: 'pages.fixture', csrfToken: 'fixture' } : {})));
    await api.initialize('juanzozaya06.github.io', '');
    await api.login('test');
    const headers = () => new Headers(calls.calls.mostRecent().args[1]?.headers);
    expect(headers().get('Authorization')).toBe('Bearer pages.fixture');
    expect(calls.calls.mostRecent().args[1]?.credentials).toBe('omit');
    await api.request('/public/example');
    expect(headers().has('Authorization')).toBeFalse();
    await api.logout();
    expect(headers().get('X-CSRF-Token')).toBe('fixture');
    expect(headers().get('Authorization')).toBe('Bearer pages.fixture');
    await api.wedding();
    expect(headers().has('Authorization')).toBeFalse();
  });
  it('evita enviar la contraseña desde un puerto aleatorio y admite el 4200', async () => {
    const api = new CommercialApiService();
    const fetchSpy = spyOn(window, 'fetch').and.callFake(async () => new Response('{}'));
    await api.initialize('127.0.0.1', '49956');
    fetchSpy.calls.reset();
    await expectAsync(api.login('test')).toBeRejectedWithError(/4200/);
    expect(fetchSpy).not.toHaveBeenCalled();
    await api.initialize('127.0.0.1', '4200');
    await api.login('test');
    expect(fetchSpy.calls.allArgs().some(args => args[0] === '/api/auth/login')).toBeTrue();
  });

  it('usa el subdominio de producción y reserva el proxy para localhost', async () => {
    const productionApi = 'https://api.labodadelsiglo.app';
    const fetchSpy = spyOn(window, 'fetch').and.callFake(
      async (input) =>
        new Response(
          JSON.stringify(
            String(input).endsWith('commercial-config.json')
              ? {
                  apiBaseUrl: productionApi,
                  adminApiBaseUrl: productionApi,
                  localAdminApiBaseUrl: '/api',
                }
              : {},
          ),
          { status: 200 },
        ),
    );
    for (const [hostname, adminBase] of [
      ['labodadelsiglo.app', productionApi],
      ['localhost', '/api'],
      ['127.0.0.1', '/api'],
    ]) {
      const api = new CommercialApiService();
      await api.initialize(hostname, '4200');
      await api.request('/auth/me', 'GET', undefined, true);
      expect(fetchSpy.calls.mostRecent().args[0]).toBe(adminBase + '/auth/me');
      expect(fetchSpy.calls.mostRecent().args[1]?.credentials).toBe('include');
      expect(api.endpoint('/public/photo-upload')).toBe(
        adminBase + '/public/photo-upload',
      );
    }
  });
  it('consulta Railway directamente y mantiene el login en el proxy del mismo origen', async () => {
    const api = new CommercialApiService();
    const railway = 'https://wedding-api-production-3e17.up.railway.app';
    const fetchSpy = spyOn(window, 'fetch').and.callFake(
      async (input) =>
        new Response(
          JSON.stringify(
            String(input).endsWith('commercial-config.json')
              ? {
                  apiBaseUrl: railway,
                  adminApiBaseUrl: '/api',
                  weddingCode: 'andrea-y-luis',
                }
              : {},
          ),
          { status: 200 },
        ),
    );
    await api.initialize('127.0.0.1', '4200');
    await api.request('/public/example');
    expect(fetchSpy.calls.mostRecent().args[0]).toBe(
      railway + '/public/example',
    );
    expect(fetchSpy.calls.mostRecent().args[1]?.credentials).toBe('omit');
    await api.request(
      '/auth/login',
      'POST',
      { wedding_code: 'andrea-y-luis', password: 'test' },
      true,
    );
    expect(fetchSpy.calls.mostRecent().args[0]).toBe('/api/auth/login');
    expect(fetchSpy.calls.mostRecent().args[1]?.credentials).toBe('include');
    expect(api.endpoint('/public/photo-upload')).toBe(
      railway + '/public/photo-upload',
    );
    expect(api.endpoint('/admin/private-photo', true)).toBe(
      '/api/admin/private-photo',
    );
  });
  it('envía cookies y CSRF solamente en peticiones administrativas', async () => {
    const api = new CommercialApiService();
    const fetchSpy = spyOn(window, 'fetch').and.callFake(
      async (input, init) => {
        const path = String(input);
        const result = path.endsWith('/auth/login')
          ? { csrfToken: 'csrf-test' }
          : {
              slug: 'andrea-y-luis',
              partnerOne: 'Andrea',
              partnerTwo: 'Luis',
              events: [],
            };
        return new Response(JSON.stringify(result), { status: 200 });
      },
    );
    await api.login('password');
    expect(JSON.parse(fetchSpy.calls.first().args[1]!.body as string)).toEqual({
      wedding_code: 'andrea-y-luis',
      password: 'password',
    });
    await api.request('/public/weddings/andrea-y-luis/invitations/ABC123');
    expect(fetchSpy.calls.mostRecent().args[1]?.credentials).toBe('omit');
    await api.request('/admin/example', 'PUT', {}, true);
    const options = fetchSpy.calls.mostRecent().args[1]!;
    expect(options.credentials).toBe('include');
    expect((options.headers as Record<string, string>)['X-CSRF-Token']).toBe(
      'csrf-test',
    );
  });
  it('genera enlaces con solo el código de invitación', () => {
    const api = new CommercialApiService();
    expect(new URL(api.invitationUrl('ABC123')).pathname).toMatch(/\/ABC123$/);
    expect(api.invitationUrl('ABC123')).not.toContain('/andrea-y-luis/');
  });

  it('comparte un uploader por dominio sin códigos de boda ni de invitación', () => {
    const api = new CommercialApiService();
    const url = new URL(api.photoUploadUrl());
    expect(url.pathname).toMatch(/\/upload$/);
    expect(url.search).toBe('');
    expect(api.photoPath()).toBe('/public/weddings/andrea-y-luis');
  });
});
