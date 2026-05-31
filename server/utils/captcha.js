export function generateDigits(length) {
    let result = "";
    for (let i = 0; i < length; i += 1) {
        result += Math.floor(Math.random() * 10);
    }
    return result;
}

export function buildCaptchaSvg(code) {
    const width = 120;
    const height = 42;
    const chars = code.split("");
    const lines = Array.from({ length: 4 }).map(() => {
        const x1 = Math.floor(Math.random() * width);
        const y1 = Math.floor(Math.random() * height);
        const x2 = Math.floor(Math.random() * width);
        const y2 = Math.floor(Math.random() * height);
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#c4c9d4" stroke-width="1"/>`;
    });
    const text = chars
        .map((char, index) => {
            const x = 18 + index * 24 + Math.floor(Math.random() * 4);
            const y = 28 + Math.floor(Math.random() * 6);
            const rotate = Math.floor(Math.random() * 18) - 9;
            return `<text x="${x}" y="${y}" font-size="22" fill="#1f2937" transform="rotate(${rotate} ${x} ${y})" font-family="Arial">${char}</text>`;
        })
        .join("");

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" fill="#f3f4f6" rx="6" />
    ${lines.join("")}
    ${text}
</svg>`;
}
