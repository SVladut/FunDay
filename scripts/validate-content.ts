import { readdir } from 'node:fs/promises';
import { baseAchievements } from '../src/content/achievements.ts';
import { seasonRegistry } from '../src/content/seasons/index.ts';
import { validateContent } from '../src/content/seasons/schema.ts';

const errors = validateContent(seasonRegistry, baseAchievements);
const directory = new URL('../src/content/seasons/', import.meta.url);
const files = (await readdir(directory)).filter((file) => /^season-\d+\.ts$/.test(file));
for (const file of files) {
  const id = file.slice(0, -3);
  const module = await import(new URL(file, directory).href);
  const definition = seasonRegistry.find((item) => item.id === id && !('placeholder' in item));
  if (!definition || !Object.values(module).includes(definition)) errors.push(`${file}: export the definition and register it in index.ts`);
}
for (const season of seasonRegistry) {
  if (!('placeholder' in season) && !files.includes(`${season.id}.ts`)) errors.push(`${season.id}: missing matching season file`);
}
if (errors.length) {
  process.exitCode = 1;
  console.error(errors.join('\n'));
} else {
  console.log(`Validated ${files.length} season file(s), ${seasonRegistry.length - files.length} placeholder(s), and ${baseAchievements.length} base achievements.`);
}
