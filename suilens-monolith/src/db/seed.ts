import { db } from './index';
import { lenses } from './schema';
 
const seedLenses = [
  {
    modelName: 'Summilux-M 35mm f/1.4 ASPH.',
    manufacturerName: 'Leica',
    minFocalLength: 35, maxFocalLength: 35,
    maxAperture: '1.4', mountType: 'Leica M',
    dayPrice: '450000.00', weekendPrice: '750000.00',
    description: 'Lensa 35mm legendaris yang terkenal akan rendering dan karakternya.',
  },
  {
    modelName: 'Art 24-70mm f/2.8 DG DN',
    manufacturerName: 'Sigma',
    minFocalLength: 24, maxFocalLength: 70,
    maxAperture: '2.8', mountType: 'Sony E',
    dayPrice: '200000.00', weekendPrice: '350000.00',
    description: 'Zoom standar kelas profesional untuk sistem mirrorless.',
  },
  // ... lensa lainnya
];
 
async function seed() {
  console.log('Seeding lenses...');
  await db.insert(lenses).values(seedLenses);
  console.log(`Seeded ${seedLenses.length} lenses.`);
  process.exit(0);
}
 
seed().catch((error) => { console.error(error); process.exit(1); });
