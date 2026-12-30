/** One drawing style for the dashboard: round ends, two-pixel lines, nothing filled. */
const paths: Record<string, string> = {
  Today: 'M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z',
  Orders: 'M6 3.5h12v17l-3-1.8-3 1.8-3-1.8-3 1.8zM9 8.5h6M9 12.5h6',
  Till: 'M4 13h16v6.5H4zM6.5 13 8 5h8l1.500 8M10 9h4M10.500 16.300h3',
  Menu: 'M7 3.500V9a2.500 2.500 0 0 0 5 0V3.500M9.500 11.500v9M17 3.500c-2 1.500-2.500 4-2.500 7H17m0-7v17',
  Stock: 'M4 8l8-4 8 4v8.500l-8 4-8-4zM4 8l8 4 8-4M12 12v8.500',
  Sales: 'M4 20h16M7 16v-4M12 16V5M17 16V9',
  Promotions: 'M4 12.500V5a1 1 0 0 1 1-1h7.500l8 8-8.500 8.500zM8.500 8.500h.01',
  Customers: 'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-3.300 2.700-5.500 6-5.500s6 2.200 6 5.500M16 5a3.300 3.300 0 0 1 0 6.200M18 15c1.900.700 3 2.500 3 5',
  Catering: 'M3.500 17h17M5 17a7 7 0 0 1 14 0M12 10V7.500M10.500 7.500h3M3.500 20h17',
  Payments: 'M4 6h16v12H4zM4 10h16M7.500 14.500h3',
  Plan: 'M5 5.500h14v14H5zM5 10h14M9 3.500v4M15 3.500v4M9 15l2 2 4-4',
  WhatsApp: 'M4 20l1.300-4A8 8 0 1 1 8.500 19zM8.500 10.500h7M8.500 13.500h4.500',
  Hours: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 7.500V12l3 2',
  People: 'M12 11.500a3.800 3.800 0 1 0 0-7.600 3.800 3.800 0 0 0 0 7.600zM4.500 20.500c0-3.600 3.300-6 7.500-6s7.500 2.400 7.500 6',
  Kitchens: 'M4 10l1.500-5.500h13L20 10M5.500 11v9h13v-9M4 10a2.600 2.600 0 0 0 5.300 0 2.700 2.700 0 0 0 5.400 0A2.600 2.600 0 0 0 20 10M10 20v-5h4v5',
  Settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  'Add a kitchen': 'M12 5v14M5 12h14',
  Password: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  Website: 'M10 5H5v14h14v-5M14 4.500h5.500V10M19 5l-8 8',
  Out: 'M10 4.500H5v15h5M14 8l4 4-4 4M18 12H9',
};
const same: Record<string, string> = { Deliveries: 'Orders', Overview: 'Today' };

export function Icon({ name, className = 'size-5.5' }: { name: string; className?: string }) {
  return <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}><path d={paths[same[name] ?? name] ?? paths.Orders} /></svg>;
}
