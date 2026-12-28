interface MetricProps {
  label: string;
  value: string | number;
}

export function Metric({ label, value }: MetricProps) {
  return (
    <div className="rounded-xl bg-well p-3.5">
      <small>{label}</small>
      <b className="mt-[7px] block text-lg md:text-[22px]">{value}</b>
    </div>
  );
}
