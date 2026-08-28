export function SeatingFullBleed({ children }: { children: React.ReactNode }) {
  return (
    <div data-seating-fullbleed className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {children}
    </div>
  );
}
