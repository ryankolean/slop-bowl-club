// Sauces carry no filter any more (T73). The sauce entrances still call this before they move a layer;
// T74 redraws those entrances and this file goes with them.

export function clearGoo(layer: SVGGElement): void {
  layer.removeAttribute("filter");
}
