"""How numbers, codes, ids and amounts are said."""

from support import WordTest, words_in


class Numbers(WordTest):
    def test_a_number_is_said_with_its_unit(self):
        self.assert_said({"200ms": "two hundred milliseconds", "200MB": "two hundred megabytes"})

    def test_four_digits_are_read_in_pairs(self):
        self.assert_said({"8080": "eighty eighty"})

    def test_an_ordinal_is_an_ordinary_word_said_as_it_is_written(self):
        [word] = words_in("1st")
        self.assertEqual((word.said, word.kind), ("1st", "common"))


class Ids(WordTest):
    def test_an_id_of_letters_and_digits_is_read_sign_by_sign(self):
        self.assert_said(
            {
                "4e2": "four E two",
                "7c5": "seven C five",
                "a3f9": "A three F nine",
                "b71c": "B seven one C",
            }
        )

    def test_a_number_behind_letters_is_read_as_a_number(self):
        self.assert_said(
            {
                "p99": "P ninety nine",
                "b71": "B seventy one",
                "x86": "X eighty six",
                "h264": "H two sixty four",
                "base64": "base sixty four",
                "v1.2": "V one point two",
            }
        )

    def test_a_number_that_begins_with_a_nought_is_read_digit_by_digit(self):
        self.assert_said({"c09": "C zero nine"})


class StatusCodes(WordTest):
    def test_a_code_from_400_on_with_a_nought_in_its_middle_is_read_digit_by_digit(self):
        self.assert_said({"401": "four oh one", "403.": "four oh three", "502": "five oh two"})

    def test_any_other_code_is_read_as_a_number(self):
        self.assert_said({"429": "four hundred twenty nine", "500": "five hundred"})

    def test_a_code_below_400_is_read_digit_by_digit_only_in_a_line_that_speaks_of_codes(self):
        self.assert_said({"301": "three hundred one"})
        said = [word.said for word in words_in("Status 301 or 200")]
        self.assertEqual(said, ["Status", "three oh one", "or", "two hundred"])


class Amounts(WordTest):
    def test_an_amount_of_memory_is_said_in_binary_units(self):
        self.assert_said(
            {
                "64Ki": "sixty four kibby bytes",
                "512Mi": "five hundred twelve mebby bytes",
                "512MiB": "five hundred twelve mebby bytes",
                "2Gi": "two gibby bytes",
                "1.5Gi": "one point five gibby bytes",
                "Mi": "mebby bytes",
            }
        )

    def test_one_of_a_unit_is_said_in_the_singular(self):
        self.assert_said({"1Gi": "one gibby byte"})

    def test_an_m_behind_a_number_from_50_on_is_thousandths_of_a_cpu(self):
        self.assert_said(
            {
                "100m": "one hundred milli cores",
                "1500m": "one thousand five hundred milli cores",
            }
        )

    def test_an_m_behind_a_smaller_number_is_that_only_in_a_line_that_speaks_of_a_cpu(self):
        self.assert_said({"5m": "five M"})
        said = [word.said for word in words_in("It asks for 5m of CPU.")]
        self.assertEqual(said, ["It", "asks", "for", "five milli cores", "of", "CPU"])

    def test_two_amounts_with_a_slash_between_them_are_both_said(self):
        self.assert_said(
            {
                "128Mi/256Mi.": "one hundred twenty eight mebby bytes slash "
                "two hundred fifty six mebby bytes"
            }
        )
