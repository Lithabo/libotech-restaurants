import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 p-6">
      <h1 className="title text-5xl">We could not find that page</h1>
      <p className="text-lg">Check the web address, or go back to the menu.</p>
      <Link className="btn btn-main self-start" href="/">Open the menu</Link>
    </main>
  );
}
