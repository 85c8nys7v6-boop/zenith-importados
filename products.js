// Catálogo y disponibilidad confirmados.
const PRODUCTS = [
  {
    id: "jd-01", name: "Jordan Diamond", brand: "Jordan Diamond",
    category: "Shorts", price: 30000,
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: ["Consultar color"], stock: "available",
    description: "Short deportivo negro con detalles blancos. Colores a consultar.",
    image: "assets/jordan-diamond.jpeg"
  },
  {
    id: "nocta-01", name: "Conjunto Nocta", brand: "Nocta",
    category: "Conjuntos", price: 45000,
    sizes: ["XL"], colors: ["Rojo"], stock: "limited",
    description: "Únicamente disponible en rojo, talle XL.",
    image: "assets/nocta.jpeg"
  },
  {
    id: "tascani-01", name: "Conjunto Tascani", brand: "Tascani",
    category: "Conjuntos", price: 45000,
    sizes: [], colors: [], stock: "out",
    description: "Sin stock por el momento.",
    image: "assets/tascani.jpeg"
  }
];
