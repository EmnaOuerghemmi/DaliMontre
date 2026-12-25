export const AccountTitle = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
    <h1 className="text-4xl leading-none">{title}</h1>
    {children}
  </div>
);
