import styles from "./KeyCells.module.css";
import type { KeyCell } from "./keyCellData";

interface KeyCellsProps {
  cells: KeyCell[];
  size: "main" | "minor";
}

export function KeyCells({ cells, size }: KeyCellsProps) {
  if (cells.length === 0) return null;
  return (
    <dl className={styles.cells} data-size={size}>
      {cells.map((cell) => (
        <div key={cell.label} className={styles.cell}>
          <dt className={styles.label}>{cell.label}</dt>
          <dd className={styles.value}>
            {cell.value}
            {cell.unit ? <small>{cell.unit}</small> : null}
          </dd>
          {cell.detail ? <dd className={styles.detail}>{cell.detail}</dd> : null}
        </div>
      ))}
    </dl>
  );
}
