import { loadConfig } from '../src/config';

describe('loadConfig', () => {
  it('provides development defaults', () => {
    const config = loadConfig({});
    expect(config.port).toBe(4000);
    expect(config.mongoUri).toBe('mongodb://127.0.0.1:27017/ticket_booking');
    expect(config.admin.email).toBe('admin@example.com');
  });

  it('reads values from the environment', () => {
    const config = loadConfig({ PORT: '8080', MONGODB_URI: 'mongodb://db:27017/x', JWT_SECRET: 's3cret' });
    expect(config).toMatchObject({ port: 8080, mongoUri: 'mongodb://db:27017/x', jwtSecret: 's3cret' });
  });
});
