export type MapRouteColor = {
  id: string;
  color: string;
};

function colorFromHue(hue: number) {
  const saturation = 0.72;
  const lightness = 0.42;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const section = hue / 60;
  const secondary = chroma * (1 - Math.abs((section % 2) - 1));
  const rgb =
    section < 1
      ? [chroma, secondary, 0]
      : section < 2
        ? [secondary, chroma, 0]
        : section < 3
          ? [0, chroma, secondary]
          : section < 4
            ? [0, secondary, chroma]
            : section < 5
              ? [secondary, 0, chroma]
              : [chroma, 0, secondary];
  const offset = lightness - chroma / 2;
  return `#${rgb
    .map((channel) =>
      Math.round((channel + offset) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function createMapRouteColors(routes: MapRouteColor[]) {
  const groups = new Map<string, MapRouteColor[]>();
  for (const route of routes) {
    const color = /^#[\da-f]{6}$/i.test(route.color)
      ? route.color.toLowerCase()
      : "#075985";
    const group = groups.get(color) ?? [];
    group.push({ ...route, color });
    groups.set(color, group);
  }

  const colors = new Map<string, string>();
  for (const [sourceColor, group] of groups) {
    group.forEach((route, index) => {
      colors.set(
        route.id,
        group.length === 1
          ? sourceColor
          : colorFromHue((index * 360) / group.length),
      );
    });
  }

  return colors;
}
