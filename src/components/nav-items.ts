import { ShoppingCart, LayoutGrid, Package, Users, Smartphone, type LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const navItems: NavItem[] = [
  { href: "/",         label: "Nyumbani",  icon: LayoutGrid },
  { href: "/sell",     label: "Uza",       icon: ShoppingCart },
  { href: "/stock",    label: "Bidhaa",    icon: Package },
  { href: "/customers",label: "Wateja",    icon: Users },
  { href: "/mpesa",    label: "M-PESA",    icon: Smartphone },
];
