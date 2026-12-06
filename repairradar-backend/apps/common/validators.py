import io
import uuid
from PIL import Image, ImageOps
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile

ALLOWED_IMAGE_EXTENSIONS = {'jpg', 'jpeg', 'png', 'webp'}
EXT_TO_PIL_FORMAT = {
    'jpg': 'JPEG',
    'jpeg': 'JPEG',
    'png': 'PNG',
    'webp': 'WEBP',
}
ALLOWED_MIME_TYPES = {'image/jpeg', 'image/png', 'image/webp'}
MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024  # 5 MB
MAX_IMAGE_PIXELS = 20_000_000  # Prevent image decompression bombs

Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS


def validate_evidence_image_file(file_obj):
    """
    Validates uploaded image:
    1. Size under 5 MB.
    2. File extension in allowed list.
    3. Full decode verification using PIL ensuring format matches extension and respects pixel limits.
    """
    if file_obj.size > MAX_IMAGE_FILE_SIZE:
        raise ValidationError(
            f"File size exceeds maximum permitted limit of 5 MB ({file_obj.size / (1024 * 1024):.2f} MB given)."
        )

    name = getattr(file_obj, 'name', '') or ''
    ext = name.rsplit('.', 1)[-1].lower() if '.' in name else ''
    expected_format = EXT_TO_PIL_FORMAT.get(ext)
    if not expected_format:
        raise ValidationError(
            f"Invalid file extension '.{ext}'. Allowed: {', '.join(sorted(ALLOWED_IMAGE_EXTENSIONS))}"
        )

    try:
        file_obj.seek(0)
        raw_bytes = file_obj.read(MAX_IMAGE_FILE_SIZE + 1)
        if len(raw_bytes) > MAX_IMAGE_FILE_SIZE:
            raise ValidationError("File size exceeds maximum permitted limit of 5 MB.")

        # Verify integrity + format match
        img_verify = Image.open(io.BytesIO(raw_bytes))
        actual_format = (img_verify.format or '').upper()
        if actual_format != expected_format:
            raise ValidationError(
                f"File header format '{actual_format or 'unknown'}' does not match '.{ext}' extension."
            )
        img_verify.verify()

        # Perform full decode to catch truncated streams or decompression bombs
        img_decode = Image.open(io.BytesIO(raw_bytes))
        img_decode.load()
        file_obj.seek(0)
    except ValidationError:
        raise
    except Exception as exc:
        raise ValidationError("Uploaded file is corrupted, oversized, or not a valid image.") from exc


def sanitize_and_reencode_image(file_obj) -> tuple[ContentFile, str]:
    """
    Re-encodes a validated image to strip EXIF/metadata and any appended trailing bytes,
    returning `(sanitized_content_file, original_sanitized_filename)` with a randomized UUID name.
    """
    validate_evidence_image_file(file_obj)

    orig_name = (getattr(file_obj, 'name', '') or 'evidence.jpg').rsplit('/', 1)[-1].rsplit('\\', 1)[-1]
    ext = orig_name.rsplit('.', 1)[-1].lower() if '.' in orig_name else 'jpg'
    target_format = EXT_TO_PIL_FORMAT.get(ext, 'JPEG')
    canonical_ext = 'jpg' if target_format == 'JPEG' else ext.lower()

    file_obj.seek(0)
    raw_bytes = file_obj.read()
    img = Image.open(io.BytesIO(raw_bytes))
    img = ImageOps.exif_transpose(img)

    if target_format == 'JPEG' and img.mode not in ('RGB', 'L'):
        img = img.convert('RGB')

    out_buf = io.BytesIO()
    save_kwargs = {'format': target_format}
    if target_format == 'JPEG':
        save_kwargs['quality'] = 88
        save_kwargs['optimize'] = True
    img.save(out_buf, **save_kwargs)

    random_filename = f"{uuid.uuid4().hex}.{canonical_ext}"
    return ContentFile(out_buf.getvalue(), name=random_filename), orig_name[:255]
