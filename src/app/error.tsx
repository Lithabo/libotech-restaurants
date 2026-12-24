'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 p-6">
      <h1 className="title text-5xl">This page did not load</h1>
      <p className="text-lg">Your order and payment are not affected. Check your connection and try again.</p>
      <button className="btn btn-main self-start" onClick={reset}>Try again</button>
    </main>
  );
}
