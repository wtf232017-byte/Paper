import java.util.Scanner;
public class Day00Years {
    public static void main(String[] args) {
        int[] years = {2020, 2023, 2019, 2025, 2024};

        for (int i = 0; i < years.length; i++) {
            System.out.println(years[i]);
        }

        Scanner scanner = new Scanner(System.in);
        System.out.println("请输入最低发表年份");

        if (scanner.hasNextInt()) {
            int minimumYear = scanner.nextInt();
            int count = countSince(years, minimumYear);
            System.out.println("符合条件的数量 = " + count);
        } else {
            System.out.println("请输入整数年份。");
        }

        scanner.close();

        int latest = years[0];

        for (int i = 1; i < years.length; i++) {
            if (years[i] > latest) {
                latest = years[i];
            }
        }

        System.out.println("最新年份 = " + latest);
    }
    public static int countSince(int[] years, int minimumYear) {
        int count = 0;

        for (int i = 0; i < years.length; i++) {
            if (years[i] >= minimumYear) {
                count++;
            }
        }

        return count;
    }
}
