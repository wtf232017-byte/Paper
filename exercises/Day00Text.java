import java.util.Scanner;

public class Day00Text {
    public static void main(String[] args) {
        String[] titles = {
            "AI 编程效率",
            "数据库事务",
            "AI 辅助学习"
        };

        Scanner scanner = new Scanner(System.in);

        // 1 & 2. 关键词包含搜索 + trim() 去空格 + 空关键词拦截
        System.out.println("=== 1. 标题关键词搜索 ===");
        System.out.print("请输入搜索关键词：");
        String rawKeyword = scanner.nextLine();
        searchTitles(titles, rawKeyword);

        // 3. 对比 == 与 equals
        System.out.println();
        System.out.println("=== 2. 对比 == 与 equals ===");
        demoEqualsVsDoubleEquals();

        // 4. 对比 nextInt() + nextLine() 与统一 nextLine()
        System.out.println();
        System.out.println("=== 3. Scanner 换行符问题对比 ===");
        demoScannerNewline(scanner);

        scanner.close();
    }

    /**
     * 按关键词在标题数组中执行包含匹配。
     * 先用 trim() 去除首尾空白；若结果为空则直接返回，避免 contains("") 误匹配全部标题。
     */
    public static void searchTitles(String[] titles, String rawKeyword) {
        String keyword = rawKeyword.trim();

        if (keyword.isEmpty()) {
            System.out.println("关键词为空（或仅包含空格），未执行搜索。");
            return;
        }

        int matchCount = 0;
        for (int i = 0; i < titles.length; i++) {
            if (titles[i].contains(keyword)) {
                System.out.println("匹配到：" + titles[i]);
                matchCount++;
            }
        }

        if (matchCount == 0) {
            System.out.println("未找到包含 \"" + keyword + "\" 的标题（共 0 条）。");
        } else {
            System.out.println("共匹配到 " + matchCount + " 条标题。");
        }
    }

    /**
     * 使用 new String(...) 显式创建两个独立对象，避免字符串常量池复用掩盖 == 与 equals 的区别。
     */
    public static void demoEqualsVsDoubleEquals() {
        String first = new String("AI");
        String second = new String("AI");

        System.out.println("first == second: " + (first == second));
        System.out.println("first.equals(second): " + first.equals(second));
    }

    /**
     * 演示两种读取“数字 + 下一行文本”的方式：
     * 方式 A：nextInt() 后残留换行符，导致紧接着的 nextLine() 读到空行；
     * 方式 B：统一用 nextLine() 读取，再把数字文本转换成 int。
     */
    public static void demoScannerNewline(Scanner scanner) {
        System.out.println("[方式 A] 使用 nextInt() 后直接 nextLine()：");
        System.out.print("请输入一个整数年份（例如 2025）：");
        if (scanner.hasNextInt()) {
            int year = scanner.nextInt();
            // 注意：这里故意没有先调用一次 scanner.nextLine() 清理残留换行符，用来观察现象
            System.out.print("请紧接着输入一个标题：");
            String lineAfterInt = scanner.nextLine();
            System.out.println("读到的年份 = " + year + "，紧接着 nextLine() 读到的内容 = \"" + lineAfterInt + "\"");
        } else {
            // 输入不是整数时，先清掉这一行错误输入，避免影响后续演示
            String invalid = scanner.nextLine();
            System.out.println("输入的 \"" + invalid + "\" 不是整数，跳过方式 A。");
        }

        System.out.println();
        System.out.println("[方式 B] 统一使用 nextLine() 再解析数字：");
        System.out.print("请再次输入一个整数年份（例如 2025）：");
        String yearLine = scanner.nextLine().trim();
        try {
            int parsedYear = Integer.parseInt(yearLine);
            System.out.print("请紧接着输入一个标题：");
            String titleLine = scanner.nextLine();
            System.out.println("解析后的年份 = " + parsedYear + "，紧接着 nextLine() 读到的内容 = \"" + titleLine + "\"");
        } catch (NumberFormatException e) {
            System.out.println("输入的 \"" + yearLine + "\" 无法解析为整数。");
        }
    }
}
