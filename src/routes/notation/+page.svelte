<script lang="ts">
    const notation = [
        { symbol: "R L U D F B", meaning: "右、左、上、下、前、後面，順時針轉 90°（正對那一面看）" },
        { symbol: "R'", meaning: "加上 ' 代表逆時針" },
        { symbol: "U2", meaning: "轉 180°，順逆時針結果一樣" },
        { symbol: "r f l", meaning: "小寫：連同中間層一起轉兩層" },
        { symbol: "M", meaning: "左右之間的中間層，方向跟 L 一樣" },
        { symbol: "x y z", meaning: "整顆方塊轉向，方向分別跟 R、U、F 一樣；不算步數" },
        { symbol: "(R U R' U')", meaning: "括號只是分組方便記，照順序轉就好" },
    ];
</script>

<div class="overflow-hidden rounded-lg border border-divider">
    <table class="data-table w-full border-collapse text-left text-sm">
        <thead>
            <tr>
                <th scope="col" class="px-4 py-2">記號</th>
                <th scope="col" class="px-4 py-2">意思</th>
            </tr>
        </thead>
        <tbody>
            {#each notation as row}
                <tr class="border-t border-divider">
                    <td class="whitespace-nowrap px-4 py-3 align-top">
                        <code class="inline-code font-sans text-sm font-medium [word-spacing:0.14em]">{row.symbol}</code>
                    </td>
                    <td class="px-4 py-3 leading-6 [text-wrap:pretty]">{row.meaning}</td>
                </tr>
            {/each}
        </tbody>
    </table>
</div>
