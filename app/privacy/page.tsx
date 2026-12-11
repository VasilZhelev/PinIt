import type { Metadata } from "next";

export const metadata: Metadata = { title: "Поверителност · PinIt" };

/** Public privacy notice (also linked from the Google sign-in consent screen). */
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-xl px-5 py-10 text-[16px] leading-relaxed">
      <h1 className="text-[28px] font-bold">Поверителност</h1>
      <p className="mt-4">
        PinIt е приложение за сигнали за проблеми в град Добрич. Пазим само това, което е нужно, за да работи.
      </p>
      <h2 className="mt-6 text-[20px] font-semibold">Какво събираме</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Имейл и роля в профила (гражданин или администратор). При вход с Google: имейл, име и снимка от Google.</li>
        <li>Сигналите, които подаваш: снимка, местоположение, категория и описание.</li>
        <li>Съобщения за липса на ток или вода по квартал.</li>
      </ul>
      <h2 className="mt-6 text-[20px] font-semibold">За какво го ползваме</h2>
      <p className="mt-2">
        Само за да покажем сигналите на картата, да ги насочим към служителите на общината и да ти покажем как върви
        решаването им. Не продаваме и не споделяме данни с трети страни за реклама.
      </p>
      <h2 className="mt-6 text-[20px] font-semibold">Изтриване</h2>
      <p className="mt-2">Можеш да поискаш изтриване на профила и данните си от екипа на PinIt.</p>
    </main>
  );
}
