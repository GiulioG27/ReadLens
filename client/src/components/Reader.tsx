import { text } from "../data/text";

export default function Reader() {
  const paragraphs = text.content.split("\n\n").filter(Boolean);
  //yeah i don't think we'll be able to extract title and author for any text
  return (
    <div className="min-h-screen bg-[#faf9f6]">
      {/* Fixed top bar */}
      <header className="fixed top-0 left-0 right-0 z-10 bg-[#faf9f6] border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <span className="text-sm text-gray-500 font-sans tracking-wide truncate">
          {text.title}
        </span>
        <button
          disabled
          className="text-xs font-sans border border-gray-300 rounded px-2 py-1 text-gray-400 cursor-default select-none"
        >
          IT / EN
        </button>
      </header>

      {/* Main content */}
      <main className="pt-16 pb-20 px-6 flex justify-center">
        <article className="w-full max-w-[65ch]">
          <div className="mt-10 mb-8">
            <h1 className="font-serif text-2xl font-bold text-gray-900 mb-1">
              {text.title}
            </h1>
            <p className="font-sans text-sm text-gray-500">{text.author}</p>
          </div>

          <div className="space-y-5">
            {paragraphs.map((para, i) => (
              <p
                key={i}
                className="font-serif text-[1.125rem] leading-[1.8] text-gray-800 text-justify"
              >
                {para}
              </p>
            ))}
          </div>
        </article>
      </main>
    </div>
  );
}
