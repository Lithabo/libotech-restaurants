import type { Metadata } from 'next';
import { Home } from './home';
export const metadata: Metadata = { title: { absolute: 'LiboTech Kitchens' }, description: 'Till, online orders, kitchen board, stock and staff for South African kitchens.' };
export default function Page() { return <Home />; }
