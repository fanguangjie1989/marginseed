import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'MarginSeed: Profit Calculator & Sample CRM for TikTok Shop',
    short_name: 'MarginSeed',
    description:
      'True TikTok Shop US/UK profit & GMV Max guard, local Settlement XLSX/CSV X-Ray, and zero-ban 14-day Creator Sample CRM in Chrome Side Panel.',
    version: '0.1.0',
    minimum_chrome_version: '116',
    action: {
      default_title: 'Open MarginSeed Side Panel',
    },
    permissions: ['sidePanel', 'storage', 'activeTab'],
    host_permissions: [
      'https://seller-us.tiktok.com/*',
      'https://seller-uk.tiktok.com/*',
      'https://seller.tiktok.com/*',
      'https://affiliate-us.tiktok.com/*',
      'https://affiliate.tiktok.com/*',
    ],
  },
});
