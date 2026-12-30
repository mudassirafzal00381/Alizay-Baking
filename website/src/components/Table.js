// A small table. On a phone every row becomes a block with the names in front of the values
// (globals.css); the roles keep it a table for screen readers there.
const Table = ({ label, head, rows }) => (
  <table className="table" role="table" aria-label={label}>
    <thead role="rowgroup"><tr role="row">{head.map((name) => <th key={name} scope="col" role="columnheader">{name}</th>)}</tr></thead>
    <tbody role="rowgroup">{rows.map(([first, ...cells]) => (
      <tr key={first} role="row">
        <th scope="row" role="rowheader">{first}</th>
        {cells.map((cell, index) => <td key={head[index + 1]} role="cell" data-name={head[index + 1]}>{cell}</td>)}
      </tr>
    ))}</tbody>
  </table>
);
export default Table;
