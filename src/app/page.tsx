import Link from 'next/link';

export default function HomePage() {
  return (
    <div>
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              'linear-gradient(120deg, rgba(11,61,46,0.88), rgba(11,61,46,0.55)), url("https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1800&q=80")',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
        <div className="container flex min-h-[calc(100vh-4.25rem)] flex-col justify-end pb-16 pt-24 text-[#f4faf7]">
          <p className="animate-rise font-[family-name:var(--font-display)] text-5xl sm:text-7xl font-extrabold tracking-tight">
            CreatorMe
          </p>
          <h1 className="animate-rise-delay mt-4 max-w-2xl text-2xl sm:text-3xl font-semibold leading-snug">
            Support creators directly with UPI.
          </h1>
          <p className="animate-rise-delay mt-4 max-w-xl text-base sm:text-lg text-[#d7e8df]">
            Fans unlock posts and chat with creators. Payment goes straight to their UPI — no platform cut.
          </p>
          <div className="animate-rise-delay mt-8 flex flex-wrap gap-3">
            <Link href="/register?role=creator" className="btn btn-accent">
              Become a creator
            </Link>
            <Link href="/explore" className="btn btn-ghost border-white/30 text-white hover:bg-white/10">
              Explore creators
            </Link>
          </div>
        </div>
      </section>

      <section className="container py-16 sm:py-20">
        <h2 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-bold">
          How it works
        </h2>
        <p className="muted mt-3 max-w-2xl text-lg">
          A simple way to support creators in India — publish, unlock with UPI, then chat.
        </p>

        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {[
            {
              title: 'UPI support',
              body: 'Fans pay the creator’s UPI ID, submit a UTR, and wait for confirmation.',
            },
            {
              title: '100% to creators',
              body: 'Money goes straight to the creator’s bank via UPI. We take no cut.',
            },
            {
              title: 'Unlock & chat',
              body: 'After confirmation, fans can read locked posts and message the creator.',
            },
          ].map((item) => (
            <div key={item.title}>
              <h3 className="font-[family-name:var(--font-display)] text-xl font-bold">{item.title}</h3>
              <p className="muted mt-2 leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
