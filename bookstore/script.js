
const books = [
  { id: 1, title: "The Hobbit", author: "J.R.R. Tolkien", cat: "Fantasy", price: 399, color: "#1F6F6B" },
  { id: 2, title: "Pride and Prejudice", author: "Jane Austen", cat: "Classics", price: 249, color: "#6B2D5C" },
  { id: 3, title: "Sapiens", author: "Yuval Noah Harari", cat: "Non-fiction", price: 499, color: "#9A4A1F" },
  { id: 4, title: "The Alchemist", author: "Paulo Coelho", cat: "Fiction", price: 299, color: "#B5481F" },
  { id: 5, title: "Gitanjali", author: "Rabindranath Tagore", cat: "Poetry", price: 199, color: "#2F4F8F" },
  { id: 6, title: "Wings of Fire", author: "A.P.J. Abdul Kalam", cat: "Non-fiction", price: 279, color: "#C0392B" },
  { id: 7, title: "Dune", author: "Frank Herbert", cat: "Fantasy", price: 549, color: "#7A6A2A" },
  { id: 8, title: "Great Expectations", author: "Charles Dickens", cat: "Classics", price: 229, color: "#3D5A40" },
  { id: 9, title: "Malgudi Days", author: "R.K. Narayan", cat: "Fiction", price: 225, color: "#8A3B5C" },
  { id: 10, title: "Atomic Habits", author: "James Clear", cat: "Non-fiction", price: 449, color: "#1B2A41" }
];

// AWS API Gateway endpoints
const PRODUCTS_API_URL =
  "https://p0gl2nebu2.execute-api.eu-north-1.amazonaws.com/products";

const CHECKOUT_API_URL =
  "https://p0gl2nebu2.execute-api.eu-north-1.amazonaws.com/checkout";

// Shopping cart and interface state
const cart = {};
let category = "All";
let query = "";
let checkoutInProgress = false;

const $ = id => document.getElementById(id);

const money = amount =>
  "₹" + Number(amount || 0).toLocaleString("en-IN");

// Safely escape text before inserting it into HTML.
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// Load books stored in DynamoDB through the Products API.
async function loadBooksFromAPI() {
  try {
    const response = await fetch(PRODUCTS_API_URL);

    if (!response.ok) {
      throw new Error(`Products API returned ${response.status}`);
    }

    const apiBooks = await response.json();

    if (!Array.isArray(apiBooks)) {
      throw new Error("The Products API did not return a book list.");
    }

    apiBooks.forEach(book => {
      const id = book.itemId ?? book.id;

      if (
        id == null ||
        books.some(existing => String(existing.id) === String(id))
      ) {
        return;
      }

      books.push({
        id,
        title: String(book.title || "Untitled Book"),
        author: String(book.author || "Unknown Author"),
        cat: String(book.cat || "Database Books"),
        price: Math.max(0, Number(book.price) || 0),
        color: /^#[0-9A-Fa-f]{6}$/.test(book.color || "")
          ? book.color
          : "#36566F"
      });
    });

    renderFilters();
    renderGrid();
    renderCart();

    console.info("Books loaded from the Products API.");
  } catch (error) {
    console.error("Could not load books from the API:", error);
  }
}

// Render category filters.
function renderFilters() {
  const filters = $("filters");
  if (!filters) return;

  const categories = [
    "All",
    ...new Set(books.map(book => book.cat))
  ];

  filters.innerHTML = categories.map(cat => `
    <button
      type="button"
      aria-pressed="${cat === category}"
      data-cat="${escapeHTML(cat)}"
    >${escapeHTML(cat)}</button>
  `).join("");
}

// Render the book catalogue.
function renderGrid() {
  const grid = $("grid");
  if (!grid) return;

  const searchTerm = query.toLowerCase().trim();

  const filteredBooks = books.filter(book =>
    (category === "All" || book.cat === category) &&
    (
      book.title.toLowerCase().includes(searchTerm) ||
      book.author.toLowerCase().includes(searchTerm)
    )
  );

  grid.innerHTML = filteredBooks.map(book => `
    <article class="book">
      <div
        class="cover"
        style="background:${book.color}"
      >
        <b>${escapeHTML(book.title)}</b>
        <span>${escapeHTML(book.author)}</span>
      </div>

      <h3>${escapeHTML(book.title)}</h3>
      <p class="by">${escapeHTML(book.author)}</p>

      <div class="buy">
        <strong>${money(book.price)}</strong>
        <button
          type="button"
          data-add="${escapeHTML(book.id)}"
          aria-label="Add ${escapeHTML(book.title)} to cart"
        >Add to cart</button>
      </div>
    </article>
  `).join("");

  const empty = $("empty");
  if (empty) empty.hidden = filteredBooks.length > 0;
}

// Render cart items, quantities and total.
function renderCart() {
  const cartList = $("cartList");
  if (!cartList) return;

  const items = Object.entries(cart)
    .map(([id, quantity]) => ({
      book: books.find(book => String(book.id) === String(id)),
      quantity
    }))
    .filter(item => item.book && item.quantity > 0);

  cartList.innerHTML = items.map(({ book, quantity }) => `
    <li>
      <div>
        <strong>${escapeHTML(book.title)}</strong>
        <br>
        <small>${money(book.price)}</small>
      </div>

      <div class="qty">
        <button
          type="button"
          data-dec="${escapeHTML(book.id)}"
          aria-label="Remove one ${escapeHTML(book.title)}"
        >−</button>

        ${quantity}

        <button
          type="button"
          data-inc="${escapeHTML(book.id)}"
          aria-label="Add one ${escapeHTML(book.title)}"
        >+</button>
      </div>
    </li>
  `).join("");

  const cartEmpty = $("cartEmpty");
  if (cartEmpty) cartEmpty.hidden = items.length > 0;

  const cartCount = $("cartCount");
  if (cartCount) {
    cartCount.textContent = items.reduce(
      (sum, item) => sum + item.quantity,
      0
    );
  }

  const cartTotal = $("cartTotal");
  if (cartTotal) {
    cartTotal.textContent = money(
      items.reduce(
        (sum, item) => sum + item.quantity * item.book.price,
        0
      )
    );
  }
}

// Open or close the shopping cart drawer.
function setDrawer(open) {
  const drawer = $("drawer");
  if (!drawer) return;

  drawer.classList.toggle("open", open);
  drawer.setAttribute("aria-hidden", String(!open));
}

// Handle adding books, changing quantities and selecting categories.
document.addEventListener("click", event => {
  const target = event.target.closest("button");
  if (!target) return;

  if (target.dataset.cat !== undefined) {
    category = target.dataset.cat;
    renderFilters();
    renderGrid();
    return;
  }

  if (
    target.dataset.add !== undefined ||
    target.dataset.inc !== undefined
  ) {
    const id = String(
      target.dataset.add ?? target.dataset.inc
    );

    const bookExists = books.some(
      book => String(book.id) === id
    );

    if (!bookExists) return;

    cart[id] = (cart[id] || 0) + 1;
    renderCart();
    return;
  }

  if (target.dataset.dec !== undefined) {
    const id = String(target.dataset.dec);

    if (cart[id]) {
      cart[id]--;

      if (cart[id] <= 0) {
        delete cart[id];
      }

      renderCart();
    }
  }
});

// Search books by title or author.
if ($("search")) {
  $("search").addEventListener("input", event => {
    query = event.target.value;
    renderGrid();
  });
}

// Cart controls.
if ($("cartBtn")) {
  $("cartBtn").onclick = () => setDrawer(true);
}

if ($("closeCart")) {
  $("closeCart").onclick = () => setDrawer(false);
}

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    setDrawer(false);
  }
});

// Submit checkout task to API Gateway, which sends it to SQS.
async function handleCheckout() {
  if (checkoutInProgress) return;

  const cartEntries = Object.entries(cart).filter(
    ([, quantity]) => quantity > 0
  );

  if (!cartEntries.length) {
    alert("Add a book to your cart first.");
    return;
  }

  const checkoutButton = $("checkout");
  checkoutInProgress = true;

  if (checkoutButton) {
    checkoutButton.disabled = true;
    checkoutButton.setAttribute("aria-busy", "true");
  }

  try {
    const items = cartEntries.map(([id, quantity]) => {
      const book = books.find(
        item => String(item.id) === String(id)
      );

      if (!book) {
        throw new Error("A book in your cart could not be found.");
      }

      return {
        id: String(book.id),
        title: book.title,
        price: Number(book.price),
        quantity: Number(quantity)
      };
    });

    const total = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    const response = await fetch(CHECKOUT_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        items,
        total
      })
    });

    let result = {};

    try {
      result = await response.json();
    } catch {
      // The API may return an empty or non-JSON response.
    }

    if (!response.ok) {
      throw new Error(
        result.message || `Checkout request failed (${response.status}).`
      );
    }

    // Clear the cart only after the API accepts the task.
    for (const [id] of cartEntries) {
      delete cart[id];
    }

    renderCart();
    setDrawer(false);

    alert(
      "Your checkout task was submitted successfully! " +
      "This is a demo checkout; no payment has been taken."
    );

    console.info("Checkout task accepted by API Gateway.");
  } catch (error) {
    console.error("Checkout error:", error);

    alert(
      "Could not submit checkout. Your cart has been kept. " +
      "Please try again."
    );
  } finally {
    checkoutInProgress = false;

    if (checkoutButton) {
      checkoutButton.disabled = false;
      checkoutButton.removeAttribute("aria-busy");
    }
  }
}

if ($("checkout")) {
  $("checkout").onclick = handleCheckout;
}

// Initial page rendering.
renderFilters();
renderGrid();
renderCart();

// Load additional books from DynamoDB.
loadBooksFromAPI();