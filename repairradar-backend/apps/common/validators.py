import io
from PIL import Image
from django.core.exceptions import ValidationError

ALLOWED_IMAGE_EXTENSIONS = {'jpg', 'jpeg', 'png', 'webp'}
ALLOWED_MIME_TYPES = {'image/jpeg', 'image/png', 'image/webp'}
MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024  # 5 MB

def validate_evidence_image_file(file_obj):
    """
    Validates uploaded image:
    1. Size under 5 MB.
    2. File extension in allowed list.
    3. Content verification using PIL to ensure actual valid image bytes.
    """
    if file_obj.size > MAX_IMAGE_FILE_SIZE:
        raise ValidationError(f"File size exceeds maximum permitted limit of 5 MB ({file_obj.size / (1024 * 1024):.2f} MB given).")

    ext = file_obj.name.split('.')[-1].lower() if '.' in file_obj.name else ''
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError(f"Invalid file extension '.{ext}'. Allowed: {', '.join(sorted(ALLOWED_IMAGE_EXTENSIONS))}")

    # Inspect image header with Pillow
    try:
        file_obj.seek(0)
        img = Image.open(io.BytesIO(file_obj.read(1024 * 64)))
        img.verify()
        file_obj.seek(0)
    except Exception as exc:
        raise ValidationError("Uploaded file is corrupted or not a valid image.") from exc
