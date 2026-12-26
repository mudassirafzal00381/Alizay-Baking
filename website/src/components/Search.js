const Search = ({ value = '', id = 'find' }) => (
  <form className="search" action="/menu" role="search">
    <label htmlFor={id}>Search the menu</label>
    <input id={id} name="q" type="search" defaultValue={value} placeholder="Chocolate, wedding, cupcake" maxLength={80} />
    <button type="submit">Search</button>
  </form>
);
export default Search;
