// The one place for the app name and the site address.
// To rename the app: change the values here, then run "npm run apply-config"
// so the link preview tags and the install file get the new name too.

const siteUrl = 'https://kyleinspires.github.io/sandsong/';

export const CONFIG = {
  name: 'Sandsong',
  siteUrl,
  siteLabel: siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, ''),
  company: 'KYLE INSPIRES LLC',
  contact: 'kyleinspires@proton.me',
  tagline: 'See your voice.',
  description: 'See your voice in sand. Sing, hum, or say a name and watch glowing sand form shapes. A simulation based on the physics of vibrating plates.',
  version: '1.0.0',
};
