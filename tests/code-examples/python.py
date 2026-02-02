# @id: data-processor
# @priority: medium
# @progress: 60
# @deps: ["pandas", "numpy"]
# @tests: ["test_data_processor.py"]
# @skills: ["data-science", "python"]
def process_data(df):
    """
    Note: Some parsers treat docstrings as comments.
    @spec: Calculate the mean of the 'value' column.
    """
    _ = "C:/users/tags/#not-a-comment"
    return df["value"].mean()
