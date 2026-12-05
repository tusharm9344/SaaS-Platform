from rest_framework import serializers


class OrganizationCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200)
    code = serializers.SlugField(max_length=50)

    def validate_name(self, value):
        return value.strip()

    def validate_code(self, value):
        return value.strip().upper()
