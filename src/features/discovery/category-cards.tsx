import Link from "next/link";
import { FoodImage } from "@/components/food-image";
import { restaurantFilterUrl, type Category } from "./catalog";

export function CategoryCards({ categories }: { categories: Category[] }) {
  return (
    <ul className="category-grid">
      {categories.map((category) => (
        <li key={category.id}>
          <Link href={restaurantFilterUrl({ category: category.slug })} className="category-tile" prefetch={false}>
            <div className="category-photo"><FoodImage path={category.image_path} alt="" sizes="100px" /></div>
            <span>{category.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
