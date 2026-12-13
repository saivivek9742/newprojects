const products = [
  { name: "Cotton T-Shirt", type: "Men", price: 499, icon: "👕" },
  { name: "Denim Jeans", type: "Men", price: 1299, icon: "👖" },
  { name: "Summer Dress", type: "Women", price: 1499, icon: "👗" },
  { name: "Silk Blouse", type: "Women", price: 899, icon: "👚" },
  { name: "Kids Jacket", type: "Kids", price: 999, icon: "🧥" },
];
const cart = [];
const $ = (id) => document.getElementById(id);

function showProducts(filter) {
  $("products").innerHTML = products
    .map((p, i) => ({ ...p, i }))
    .filter((p) => filter === "All" || p.type === filter)
    .map((p) => `<article><div class="icon">${p.icon}</div><h3>${p.name}</h3>
      <p>₹${p.price}</p><button data-add="${p.i}">Add to cart</button></article>`)
    .join("");
  document.querySelectorAll("#filters button").forEach((b) =>
    b.classList.toggle("active", b.textContent === filter));
}

function showCart() {
  $("count").textContent = cart.length;
  $("total").textContent = cart.reduce((sum, p) => sum + p.price, 0);
  $("cart").innerHTML = cart
    .map((p, i) => `<li>${p.name} – ₹${p.price} <button data-remove="${i}">Remove</button></li>`)
    .join("");
}

$("filters").innerHTML = ["All", "Men", "Women", "Kids"].map((f) => `<button>${f}</button>`).join("");
$("filters").onclick = (e) => e.target.tagName === "BUTTON" && showProducts(e.target.textContent);
document.addEventListener("click", (e) => {
  const { add, remove } = e.target.dataset;
  if (add !== undefined) cart.push(products[add]);
  if (remove !== undefined) cart.splice(remove, 1);
  showCart();
});
showProducts("All");
