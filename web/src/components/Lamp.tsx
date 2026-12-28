type Color = 'red' | 'yellow' | 'green';

// Clasele sunt scrise întregi: Tailwind le caută ca text și nu le găsește dacă sunt compuse din bucăți.
const onClasses: Record<Color, string> = {
  red: 'bg-stop shadow-[0_0_15px_#ff637677]',
  yellow: 'bg-warn',
  green: 'bg-mint shadow-[0_0_15px_#5be0be77]',
};

interface LampProps {
  color: Color;
  on: boolean;
  blink?: boolean;
}

export function Lamp({ color, on, blink = false }: LampProps) {
  return (
    <i className={`block size-[13px] rounded-full ${on ? onClasses[color] : 'bg-lamp'} ${blink ? 'animate-blink' : ''}`} />
  );
}
