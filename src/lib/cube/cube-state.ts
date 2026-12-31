import { algTokens, readPart, type Part } from "./alg-steps";
import { PIECES, type Piece } from "./cube-geometry";
import type { Shape } from "./cube-motion";
import { dot, FACE_NORMALS, FACES, fromAxisAngle, IDENTITY, multiply, rotate, type Quat, type Vec3 } from "./orientation";

export const HIDDEN = "X";
export const HOME: Quat[] = PIECES.map(() => IDENTITY);

export const invertAlg = (alg: string) =>
    algTokens(alg)
        .reverse()
        .map((token) => (token.includes("'") ? token.replace("'", "") : `${token}'`))
        .join(" ");

export const algParts = (alg: string): Part[] => algTokens(alg).map(readPart);

export function turnPieces(rotations: Quat[], { axis, layers, quarters }: Part, share = 1): Quat[] {
    const turn = fromAxisAngle(axis, (share * quarters * Math.PI) / 2);
    return rotations.map((rotation, i) =>
        layers.includes(Math.round(dot(rotate(rotation, PIECES[i].position), axis))) ? multiply(turn, rotation) : rotation,
    );
}

export function turningShape({ axis, layers, quarters }: Part, share: number): Shape {
    const angle = (share * quarters * Math.PI) / 2;
    return { axis, angles: [-1, 0, 1].map((layer) => (layers.includes(layer) ? angle : 0)) as Vec3 };
}

const place = (position: Vec3, normal: Vec3) => [...position, ...normal].map(Math.round).join().replaceAll("-0", "0");
const stickers = PIECES.flatMap((piece, i) =>
    FACES.flatMap((face, f) => {
        const facelet = piece.facelets[f];
        return facelet === null ? [] : [{ facelet, piece: i, position: piece.position, normal: FACE_NORMALS[face] }];
    }),
);
const faceletAt = new Map(stickers.map(({ facelet, position, normal }) => [place(position, normal), facelet]));

const orders = new Map<string, number[]>();

function orderAfter(token: string): number[] {
    let order = orders.get(token);
    if (!order) {
        const rotations = turnPieces(HOME, readPart(token));
        order = [];
        for (const { facelet, piece, position, normal } of stickers) {
            order[faceletAt.get(place(rotate(rotations[piece], position), rotate(rotations[piece], normal)))!] = facelet;
        }
        orders.set(token, order);
    }
    return order;
}

export const turnStickers = (state: number[], token: string): number[] => orderAfter(token).map((from) => state[from]);

export function stickersAfter(alg: string): number[] {
    return algTokens(alg).reduce(
        turnStickers,
        Array.from({ length: 54 }, (_, i) => i),
    );
}

const isCentre = ({ position }: Piece) => position.filter((part) => part !== 0).length === 1;
const isEdge = ({ position }: Piece) => position.filter((part) => part !== 0).length === 2;
const isLastLayer = (piece: Piece) => piece.position[1] === -1 && !isCentre(piece);

export type LastLayer = "hidden" | "yellow edges" | "yellow" | "shown";

export function paint(lastLayer: LastLayer, shown: (piece: Piece) => boolean = () => true): string {
    const colors: string[] = [];
    for (const { facelet, piece } of stickers) {
        const face = FACES[Math.floor(facelet / 9)];
        const yellow = lastLayer === "yellow" || (lastLayer === "yellow edges" && isEdge(PIECES[piece]));
        const visible = isLastLayer(PIECES[piece])
            ? lastLayer === "shown" || (yellow && face === "D")
            : shown(PIECES[piece]);
        colors[facelet] = visible ? face : HIDDEN;
    }
    return colors.join("");
}
