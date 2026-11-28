import AppTabs from '@/components/app-tabs';

// Native tab bar on iOS/Android (app-tabs.tsx), simple fallback on web (app-tabs.web.tsx).
export default function TabsLayout() {
  return <AppTabs />;
}
