import { loadConfig } from '../config';
import { connectMongo } from '../db/mongo';
import { createModels } from '../db/models';
import { createServices } from '../container';
import { loadDotEnv } from '../loadEnv';

const DAY = 24 * 60 * 60 * 1000;
const at = (days: number, hour: number) => {
  const d = new Date(Date.now() + days * DAY);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
};

/** Demo catalogue so the UI has something to show on first run. */
const DEMO_EVENTS = [
  { code: 'JAZZ-NIGHT', name: 'Midnight Jazz Sessions', venue: 'Blue Note Club, Mumbai', category: 'concert', startsAt: at(6, 15), price: 1499, seatsAvailable: 120, description: 'An intimate evening of modern and classic jazz with a live quartet.' },
  { code: 'DEVCONF-27', name: 'DevConf India 2027', venue: 'Bangalore International Exhibition Centre', category: 'conference', startsAt: at(40, 4), price: 4999, seatsAvailable: 800, description: 'Two days of talks on cloud, AI and developer experience.' },
  { code: 'IPL-FINAL', name: 'T20 League Final', venue: 'Wankhede Stadium, Mumbai', category: 'sports', startsAt: at(18, 14), price: 2500, seatsAvailable: 3, description: 'The season decider under the lights. Almost sold out!' },
  { code: 'HAMLET-RT', name: 'Hamlet', venue: 'Prithvi Theatre, Mumbai', category: 'theatre', startsAt: at(12, 13), price: 899, seatsAvailable: 60, description: 'A bold contemporary staging of Shakespeare’s tragedy.' },
  { code: 'STANDUP-01', name: 'Laugh Riot: Stand-up Special', venue: 'The Comedy Store, Pune', category: 'comedy', startsAt: at(3, 14), price: 699, seatsAvailable: 0, description: 'Five comics, one mic, zero chill.' },
  { code: 'SUNBURN-27', name: 'Sunburn Beach Festival', venue: 'Vagator Beach, Goa', category: 'festival', startsAt: at(75, 10), price: 3999, seatsAvailable: 5000, description: 'Three days of electronic music by the sea.' },
  { code: 'ROCK-LIVE', name: 'Indie Rock Live', venue: 'Hard Rock Cafe, Delhi', category: 'concert', startsAt: at(9, 14), price: 999, seatsAvailable: 200, description: 'Up-and-coming indie bands, loud guitars and good vibes.' },
  { code: 'AI-SUMMIT', name: 'Applied AI Summit', venue: 'HICC, Hyderabad', category: 'conference', startsAt: at(28, 4), price: 2999, seatsAvailable: 350, description: 'Practical talks on shipping AI products to production.' },
];

async function seed() {
  loadDotEnv();
  const config = loadConfig();
  const db = await connectMongo(config.mongoUri);
  const services = createServices({ db, jwtSecret: config.jwtSecret, jwtExpiresIn: config.jwtExpiresIn });
  const { Event } = createModels(db);

  await services.authService.ensureAdmin(config.admin);
  try {
    await services.authService.register({ name: 'Demo User', email: 'demo@example.com', password: 'Demo@12345' });
  } catch {
    // Demo user already exists.
  }
  for (const event of DEMO_EVENTS) {
    await Event.updateOne({ code: event.code }, { $setOnInsert: event }, { upsert: true });
  }
  console.log(`Seeded admin (${config.admin.email}), demo@example.com and ${DEMO_EVENTS.length} events.`);
  await db.close();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
