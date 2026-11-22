const image = (id, width = 900) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;

const gallery = (...ids) => ids.map((id) => image(id));

export const products = [
  {
    id: 1,
    name: "Conjunto Encaje Selene",
    category: "Conjuntos",
    price: 32900,
    oldPrice: 38900,
    description: "Corpiño + vedetina · encaje suave",
    image: image("photo-1584061554353-f8c337f5dbb9"),
    gallery: gallery("photo-1584061554353-f8c337f5dbb9", "photo-1599836641623-a596a2c44abc", "photo-1568441556126-f36ae0900180"),
    longDescription: "Un conjunto delicado con detalles de encaje para sumar un toque especial a todos los días.",
    material: "Microfibra y encaje",
    fit: "Calce suave, breteles regulables",
    sizes: "Talles de ejemplo: 85, 90 y 95",
    care: "Lavar a mano con agua fría"
  },
  {
    id: 2,
    name: "Corpiño Triángulo Nara",
    category: "Corpiños",
    price: 25400,
    description: "Sin aro · microfibra suave",
    image: image("photo-1594631775771-890a902ae42d"),
    gallery: gallery("photo-1594631775771-890a902ae42d", "photo-1587631550085-2d4bed859ea9", "photo-1572109754335-3807540beef2"),
    longDescription: "Un básico liviano y cómodo, pensado para acompañarte con una sensación natural.",
    material: "Microfibra",
    fit: "Triángulo, sin aro, breteles regulables",
    sizes: "Talles de ejemplo: 85, 90, 95 y 100",
    care: "Lavar a mano y secar a la sombra",
    badge: "Nuevo"
  },
  {
    id: 3,
    name: "Bombacha Tiro Alto Mora",
    category: "Bombachas",
    price: 15900,
    oldPrice: 18500,
    description: "Cintura cómoda · encaje floral",
    image: image("photo-1492709560992-3fa75e9e887b"),
    gallery: gallery("photo-1492709560992-3fa75e9e887b", "photo-1568441556126-f36ae0900180", "photo-1584061554353-f8c337f5dbb9"),
    longDescription: "Una bombacha de tiro alto con detalles delicados y una cintura pensada para mayor comodidad.",
    material: "Microfibra y encaje",
    fit: "Tiro alto, cobertura clásica",
    sizes: "Talles de ejemplo: S, M, L y XL",
    care: "Lavar a mano con agua fría"
  },
  {
    id: 4,
    name: "Body Encaje Aura",
    category: "Bodies",
    price: 35400,
    description: "Encaje suave · espalda regulable",
    image: image("photo-1568441556126-f36ae0900180"),
    gallery: gallery("photo-1568441556126-f36ae0900180", "photo-1599836641623-a596a2c44abc", "photo-1594631775771-890a902ae42d"),
    longDescription: "Una pieza versátil de encaje suave para usar como lencería o combinar con tus prendas favoritas.",
    material: "Encaje elastizado",
    fit: "Calce al cuerpo, espalda regulable",
    sizes: "Talles de ejemplo: S, M, L y XL",
    care: "Lavar a mano y secar a la sombra"
  },
  {
    id: 5,
    name: "Conjunto Soft Alma",
    category: "Conjuntos",
    price: 36900,
    oldPrice: 42500,
    description: "Corpiño soft + bombacha",
    image: image("photo-1599836641623-a596a2c44abc"),
    gallery: gallery("photo-1599836641623-a596a2c44abc", "photo-1584061554353-f8c337f5dbb9", "photo-1572358764342-612d02e2d2d2"),
    longDescription: "Un conjunto de líneas simples y textura suave, ideal para sumar un favorito a tu cajón.",
    material: "Microfibra suave",
    fit: "Corpiño soft, breteles regulables",
    sizes: "Talles de ejemplo: 85, 90 y 95",
    care: "Lavar a mano con agua fría"
  },
  {
    id: 6,
    name: "Pijama Satén Luna",
    category: "Pijamas",
    price: 41900,
    description: "Dos piezas · satén liviano",
    image: image("photo-1768696082915-bdc6774f94c7"),
    gallery: gallery("photo-1768696082915-bdc6774f94c7", "photo-1768696083097-600943ad9d05", "photo-1768696082668-411638a55476"),
    longDescription: "Un conjunto de dos piezas con acabado satinado para acompañar tus momentos de descanso.",
    material: "Satén liviano",
    fit: "Camisa y pantalón de calce relajado",
    sizes: "Talles de ejemplo: S, M, L y XL",
    care: "Lavar con agua fría en ciclo delicado"
  },
  {
    id: 7,
    name: "Corpiño Soft Ámbar",
    category: "Corpiños",
    price: 22900,
    description: "Con aro · breteles regulables",
    image: image("photo-1572358764342-612d02e2d2d2"),
    gallery: gallery("photo-1572358764342-612d02e2d2d2", "photo-1568441556126-f36ae0900180", "photo-1594631775771-890a902ae42d"),
    longDescription: "Un corpiño de soporte suave y diseño clásico, fácil de sumar a tus conjuntos favoritos.",
    material: "Microfibra",
    fit: "Con aro, breteles regulables",
    sizes: "Talles de ejemplo: 85, 90, 95 y 100",
    care: "Lavar a mano y secar a la sombra"
  },
  {
    id: 8,
    name: "Vedetina Siena",
    category: "Bombachas",
    price: 13900,
    description: "Microfibra suave · calce clásico",
    image: image("photo-1572109754335-3807540beef2"),
    gallery: gallery("photo-1572109754335-3807540beef2", "photo-1492709560992-3fa75e9e887b", "photo-1599836641623-a596a2c44abc"),
    longDescription: "Una vedetina clásica, de tacto suave y terminaciones simples para usar todos los días.",
    material: "Microfibra",
    fit: "Calce clásico",
    sizes: "Talles de ejemplo: S, M, L y XL",
    care: "Lavar a mano con agua fría"
  }
];
