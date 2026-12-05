import React from "react";
import { View } from "react-native";
import Svg, {
  G,
  Circle,
  Image as SvgImage,
  Text as SvgText,
  TSpan,
} from "react-native-svg";
import { useTheme } from "../ThemeContext";

/*
 * =========================================================
 * LYRICAVAULT BRAND
 * =========================================================
 *
 * The glyph (the "L + note" mark) now lives as a pair of image
 * assets instead of hand-coded SVG path data:
 *
 *   assets/mark-dark.png   (used when the app is in dark mode)
 *   assets/mark-light.png  (used when the app is in light mode)
 *
 * To change the mark going forward, replace those two PNGs —
 * keep the same filenames and a transparent background, sized
 * on a 240x240 canvas to match the ring below — and nothing in
 * this file needs to change. The dashed "vault-dial" ring is
 * still drawn here in code (it's simple, and it's theme-color
 * driven, so it isn't a good fit for a static image).
 *
 * BRAND is kept only for what SplashScreen.js actually reads
 * from it (confirmed via grep: `wordmark`, `accentWord`, `ring`).
 * The gradient hex values the old hand-coded glyph used are gone
 * — they're baked into the PNGs now, so keeping them here would
 * just be unused dead weight.
 */
export const BRAND = {
  dark: {
    wordmark: "#e8e4f0",
    accentWord: "#9d8ff0",
    ring: "#9d8ff0",
  },
  light: {
    wordmark: "#1a1730",
    accentWord: "#5a47d0",
    ring: "#5a47d0",
  },
};

const MARK_SOURCE = {
  dark: require("../../assets/mark-dark.png"),
  light: require("../../assets/mark-light.png"),
};

// The ring: two concentric circles, outer one dashed. Same center/radius
// as when the glyph itself was hand-coded paths, so the image asset lines
// up in exactly the spot the old paths used to occupy.
function Ring({ color }) {
  return (
    <>
      <Circle
        cx={113}
        cy={118}
        r={110}
        fill="none"
        stroke={color}
        strokeOpacity={0.3}
        strokeWidth={2}
        strokeDasharray="2 13"
      />
      <Circle
        cx={113}
        cy={118}
        r={94}
        fill="none"
        stroke={color}
        strokeOpacity={0.16}
        strokeWidth={1}
      />
    </>
  );
}

export default function Logo({
  variant = "mark",
  size = 96,
  showRing = true,
  style,
}) {
  const { isDark } = useTheme();
  const palette = isDark ? BRAND.dark : BRAND.light;
  const markSource = isDark ? MARK_SOURCE.dark : MARK_SOURCE.light;

  /*
   * =======================================================
   * LOCKUP
   * =======================================================
   */
  if (variant === "lockup") {
    const width = size;
    const height = size * (120 / 460);

    return (
      <View style={style}>
        <Svg width={width} height={height} viewBox="0 0 460 120">
          <G transform="translate(8,4) scale(0.35)">
            {showRing && <Ring color={palette.ring} />}
            <SvgImage
              x={0}
              y={0}
              width={240}
              height={240}
              href={markSource}
              xlinkHref={markSource}
              preserveAspectRatio="xMidYMid meet"
            />
          </G>

          {/* Wordmark */}
          <SvgText
            x={111}
            y={76}
            fontFamily="Helvetica Neue, Arial, sans-serif"
            fontSize={42}
            fontWeight="600"
            letterSpacing={0.4}
            fill={palette.wordmark}
          >
            Lyrica
            <TSpan fontWeight="800" fill={palette.accentWord}>
              Vault
            </TSpan>
          </SvgText>
        </Svg>
      </View>
    );
  }

  /*
   * =======================================================
   * MARK ONLY
   * =======================================================
   */
  return (
    <View style={style}>
      <Svg width={size} height={size} viewBox="0 0 240 240">
        {showRing && <Ring color={palette.ring} />}
        <SvgImage
          x={0}
          y={0}
          width={240}
          height={240}
          href={markSource}
          xlinkHref={markSource}
          preserveAspectRatio="xMidYMid meet"
        />
      </Svg>
    </View>
  );
}

// import React from "react";
// import { View } from "react-native";
// import Svg, {
//   Defs,
//   LinearGradient,
//   Stop,
//   G,
//   Circle,
//   Path,
//   Ellipse,
//   Text as SvgText,
//   TSpan,
// } from "react-native-svg";
// import { useTheme } from "../ThemeContext";

// // Brand colors, not theme colors. This is deliberately NOT `colors.*`
// // from useTheme() — those shift with whichever accent theme (Midnight,
// // Ocean, ...) the person has picked for the app's UI, but the logo
// // itself is always the Midnight palette. It only adapts to light vs.
// // dark, the same way any brand mark adapts to the surface it sits on,
// // never to the person's theme choice. Values are copied from
// // THEME_FAMILIES[0] ("midnight") in styles/theme.js.
// export const BRAND = {
//   dark: {
//     gradientFrom: "#c0b4ff", // accentPurpleBright (midnight dark)
//     gradientMid: "#a99bf5",
//     gradientTo: "#9d8ff0", // accentPurple (midnight dark)
//     ring: "#9d8ff0",
//     highlightOpacity: 0.5,
//     wordmark: "#e8e4f0", // textPrimary (midnight dark)
//     accentWord: "#9d8ff0",
//     // Darker duplicate of the glyph, offset behind the main one, standing
//     // in for the "side wall" of an extruded 3D shape.
//     shadowFrom: "#4a3d8f",
//     shadowTo: "#241d47",
//   },
//   light: {
//     gradientFrom: "#5a47d0", // accentPurple (midnight light)
//     gradientMid: "#4f43c4",
//     gradientTo: "#4a3db0", // btnPrimary — identical in both modes
//     ring: "#4a3db0",
//     highlightOpacity: 0.35,
//     wordmark: "#1a1730", // textPrimary (midnight light)
//     accentWord: "#4a3db0",
//     shadowFrom: "#332a70",
//     shadowTo: "#160f38",
//   },
// };

// // The note/"L" glyph — one source of truth for the path data, reused by
// // both the standalone mark and the lockup below, wrapped in a <G> so
// // callers can position/scale it with a single transform instead of
// // repeating one on every path.
// //
// // The 3D feel is built entirely from layering + gradients, not SVG blur
// // filters — react-native-svg's filter primitives (feGaussianBlur, etc.)
// // render inconsistently between iOS and Android, so a soft drop-shadow
// // via <FeDropShadow> would look different (or not render at all) per
// // platform. Layering flat shapes with offsets is a few more elements
// // but renders identically everywhere:
// //   1. a soft ground shadow (suggests the mark sits above the surface)
// //   2. a darker duplicate of the glyph, offset down-right (the "side
// //      wall" of an extruded shape)
// //   3. the actual glyph on top, unchanged
// //   4. a thin light-colored rim stroke along the same edges, suggesting
// //      a light source from the upper left
// // All offsets are proportional to the 240-unit canvas, not fixed
// // pixels, so they scale sensibly at any render size.
// function MarkGlyph({
//   palette,
//   gradientId,
//   shadowGradientId,
//   highlightId,
//   showRing,
// }) {
//   const bodyPath =
//     "M 92 62 C 92 57 96 53 101 53 L 111 53 C 116 53 120 57 120 62 L 120 152 L 158 152 C 163 152 167 156 167 161 L 167 171 C 167 176 163 180 158 180 L 101 180 C 96 180 92 176 92 171 Z";
//   const flagPath = "M 120 62 C 148 70 158 92 152 114 C 145 98 132 88 120 84 Z";

//   return (
//     <>
//       {showRing && (
//         <>
//           <Circle
//             cx={113}
//             cy={118}
//             r={104}
//             fill="none"
//             stroke={palette.ring}
//             strokeOpacity={0.3}
//             strokeWidth={2}
//             strokeDasharray="2 13"
//           />
//           <Circle
//             cx={113}
//             cy={118}
//             r={88}
//             fill="none"
//             stroke={palette.ring}
//             strokeOpacity={0.16}
//             strokeWidth={1}
//           />
//         </>
//       )}

//       {/* 1. Ground shadow */}
//       <Ellipse
//         cx={124}
//         cy={198}
//         rx={58}
//         ry={12}
//         fill={palette.shadowTo}
//         opacity={0.35}
//       />

//       {/* 2. Extrusion base — offset ~4% of the canvas */}
//       <G transform="translate(7, 8)">
//         <Path d={bodyPath} fill={`url(#${shadowGradientId})`} />
//         <Ellipse
//           cx={79}
//           cy={176}
//           rx={21}
//           ry={16}
//           transform="rotate(-14 79 176)"
//           fill={`url(#${shadowGradientId})`}
//         />
//         <Path d={flagPath} fill={`url(#${shadowGradientId})`} />
//       </G>

//       {/* 3. Top face */}
//       <Path d={bodyPath} fill={`url(#${gradientId})`} />
//       <Ellipse
//         cx={79}
//         cy={176}
//         rx={21}
//         ry={16}
//         transform="rotate(-14 79 176)"
//         fill={`url(#${gradientId})`}
//       />
//       <Path d={flagPath} fill={`url(#${gradientId})`} />

//       {/* Soft top sheen (unchanged from the flat version) */}
//       <Path
//         d="M 92 62 C 92 57 96 53 101 53 L 111 53 C 116 53 120 57 120 62 L 120 84 L 92 78 Z"
//         fill={`url(#${highlightId})`}
//         opacity={0.5}
//       />

//       {/* 4. Rim highlight — light source from the upper left */}
//       <Path
//         d={bodyPath}
//         fill="none"
//         stroke="#ffffff"
//         strokeOpacity={0.3}
//         strokeWidth={1.5}
//       />
//     </>
//   );
// }

// function BrandDefs({ palette, gradientId, shadowGradientId, highlightId }) {
//   return (
//     <Defs>
//       <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
//         <Stop offset="0%" stopColor={palette.gradientFrom} />
//         <Stop offset="55%" stopColor={palette.gradientMid} />
//         <Stop offset="100%" stopColor={palette.gradientTo} />
//       </LinearGradient>
//       <LinearGradient id={shadowGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
//         <Stop offset="0%" stopColor={palette.shadowFrom} />
//         <Stop offset="100%" stopColor={palette.shadowTo} />
//       </LinearGradient>
//       <LinearGradient id={highlightId} x1="0%" y1="0%" x2="0%" y2="100%">
//         <Stop
//           offset="0%"
//           stopColor="#ffffff"
//           stopOpacity={palette.highlightOpacity}
//         />
//         <Stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
//       </LinearGradient>
//     </Defs>
//   );
// }

// /**
//  * The LyricaVault logo, adaptive to light/dark automatically.
//  *
//  * <Logo />                        — mark only, 96x96
//  * <Logo variant="lockup" />       — mark + "LyricaVault" wordmark
//  * <Logo size={48} />              — any size; lockup scales proportionally
//  * <Logo showRing={false} />       — mark without the vault-dial ring,
//  *                                    e.g. for very small sizes (favicon,
//  *                                    tab bar) where the ring would just
//  *                                    turn to noise
//  */
// export default function Logo({
//   variant = "mark",
//   size = 96,
//   showRing = true,
//   style,
// }) {
//   const { isDark } = useTheme();
//   const palette = isDark ? BRAND.dark : BRAND.light;
//   const gradientId = isDark ? "lvMarkDark" : "lvMarkLight";
//   const shadowGradientId = isDark ? "lvShadowDark" : "lvShadowLight";
//   const highlightId = isDark ? "lvHighlightDark" : "lvHighlightLight";

//   if (variant === "lockup") {
//     const width = size;
//     const height = size * (120 / 460); // matches the 460x120 lockup canvas

//     return (
//       <View style={style}>
//         <Svg width={width} height={height} viewBox="0 0 460 120">
//           <BrandDefs
//             palette={palette}
//             gradientId={gradientId}
//             shadowGradientId={shadowGradientId}
//             highlightId={highlightId}
//           />
//           <G transform="translate(8,4) scale(0.35)">
//             <MarkGlyph
//               palette={palette}
//               gradientId={gradientId}
//               shadowGradientId={shadowGradientId}
//               highlightId={highlightId}
//               showRing={showRing}
//             />
//           </G>
//           <SvgText
//             x={108}
//             y={76}
//             fontFamily="Helvetica Neue, Arial, sans-serif"
//             fontSize={42}
//             fontWeight="600"
//             letterSpacing={0.5}
//             fill={palette.wordmark}
//           >
//             Lyrica
//             <TSpan fontWeight="800" fill={palette.accentWord}>
//               Vault
//             </TSpan>
//           </SvgText>
//         </Svg>
//       </View>
//     );
//   }

//   return (
//     <View style={style}>
//       <Svg width={size} height={size} viewBox="0 0 240 240">
//         <BrandDefs
//           palette={palette}
//           gradientId={gradientId}
//           shadowGradientId={shadowGradientId}
//           highlightId={highlightId}
//         />
//         <MarkGlyph
//           palette={palette}
//           gradientId={gradientId}
//           shadowGradientId={shadowGradientId}
//           highlightId={highlightId}
//           showRing={showRing}
//         />
//       </Svg>
//     </View>
//   );
// }
